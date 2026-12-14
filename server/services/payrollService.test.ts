import assert from "node:assert/strict";
import { computeStatutoryDeductions, STATUTORY_RATES } from "./payrollService";

// Outside India (or statutory disabled), nothing is ever deducted regardless of pay.
assert.deepEqual(
  computeStatutoryDeductions({
    statutoryApplicable: false, isTdsWorker: false, pfOptedIn: true, esiOptedIn: true,
    monthlyCtc: 50000, attendanceGrossPay: 50000, basicPercent: 50,
  }),
  { employeePf: 0, employerPf: 0, employeeEsi: 0, employerEsi: 0, tds: 0 },
);

// Below the PF wage ceiling: 12% of basic, matched by the employer.
{
  const result = computeStatutoryDeductions({
    statutoryApplicable: true, isTdsWorker: false, pfOptedIn: true, esiOptedIn: false,
    monthlyCtc: 20000, attendanceGrossPay: 20000, basicPercent: 50,
  });
  assert.equal(result.employeePf, 20000 * 0.5 * STATUTORY_RATES.pfRate);
  assert.equal(result.employerPf, result.employeePf);
  assert.equal(result.employeeEsi, 0);
}

// At/above the PF wage ceiling: flat cap, not a percentage of a larger basic.
{
  const result = computeStatutoryDeductions({
    statutoryApplicable: true, isTdsWorker: false, pfOptedIn: true, esiOptedIn: false,
    monthlyCtc: 100000, attendanceGrossPay: 100000, basicPercent: 50, // basic = 50000, well past the 15k ceiling
  });
  assert.equal(result.employeePf, STATUTORY_RATES.pfFlatAboveCeiling);
}

// ESI applies only strictly under the wage ceiling, at the employee/employer split rates.
{
  const underCeiling = computeStatutoryDeductions({
    statutoryApplicable: true, isTdsWorker: false, pfOptedIn: false, esiOptedIn: true,
    monthlyCtc: 20000, attendanceGrossPay: 20000, basicPercent: 50,
  });
  assert.equal(underCeiling.employeeEsi, 20000 * STATUTORY_RATES.esiEmployeeRate);
  assert.equal(underCeiling.employerEsi, 20000 * STATUTORY_RATES.esiEmployerRate);

  const atCeiling = computeStatutoryDeductions({
    statutoryApplicable: true, isTdsWorker: false, pfOptedIn: false, esiOptedIn: true,
    monthlyCtc: STATUTORY_RATES.esiWageCeiling, attendanceGrossPay: STATUTORY_RATES.esiWageCeiling, basicPercent: 50,
  });
  assert.equal(atCeiling.employeeEsi, 0, "ESI must not apply exactly at the ceiling");
}

// Interns/consultants get flat TDS instead of PF/ESI, even when opted in.
{
  const result = computeStatutoryDeductions({
    statutoryApplicable: true, isTdsWorker: true, pfOptedIn: true, esiOptedIn: true,
    monthlyCtc: 20000, attendanceGrossPay: 20000, basicPercent: 50,
  });
  assert.equal(result.employeePf, 0);
  assert.equal(result.employeeEsi, 0);
  assert.equal(result.tds, 20000 * 0.5 * STATUTORY_RATES.tdsFlatRate);
}

// A opted-out employee (includePf/includeEsi false) gets neither, even when eligible.
{
  const result = computeStatutoryDeductions({
    statutoryApplicable: true, isTdsWorker: false, pfOptedIn: false, esiOptedIn: false,
    monthlyCtc: 20000, attendanceGrossPay: 20000, basicPercent: 50,
  });
  assert.deepEqual(result, { employeePf: 0, employerPf: 0, employeeEsi: 0, employerEsi: 0, tds: 0 });
}

console.log("Statutory payroll (PF/ESI/TDS) checks passed.");
