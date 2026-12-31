// @ts-nocheck
import express from "express";
import {
  listVirtualOffices,
  getVirtualOffice,
  createVirtualOffice,
  updateVirtualOffice,
  deleteVirtualOffice,
  recordVirtualOfficeRentPayment,
} from "../controllers/virtualOfficeController.js";
import requireModule, { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = express.Router();

// Module locks: at least one of these must be switched on.
const virtualOfficeSales = requireModuleInSessionUnit("virtual-office-sales");
const virtualOfficesInUnit = requireModule("sales-architecture", "virtual-office-sales");

router.get("/", virtualOfficesInUnit, listVirtualOffices);
router.post("/", virtualOfficeSales, createVirtualOffice);
router.get("/:id", virtualOfficeSales, getVirtualOffice);
router.patch("/:id", virtualOfficeSales, updateVirtualOffice);
router.delete("/:id", virtualOfficeSales, deleteVirtualOffice);
router.post("/:id/rent-payments", virtualOfficeSales, recordVirtualOfficeRentPayment);

export default router;
