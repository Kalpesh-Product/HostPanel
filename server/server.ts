// @ts-nocheck
import dotenv from 'dotenv';
dotenv.config();

import dns from 'dns';
if (process.env.FORCE_GOOGLE_DNS === 'true') {
  dns.setServers(['8.8.8.8', '8.8.4.4']);
  console.log('[dns-fix] Applied Google DNS servers for local dev');
}
import express from "express";
import cors from "cors";
import multer from "multer";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { buildExistingIndexes } from "./utils/lazyCollections.js"; // keep above anything that imports a model
import authRoutes from "./routes/authRoutes.js";
import { corsConfig } from "./config/corsConfig.js";
import verifyJwt from "./middlewares/verifyJwt.js";
import blockWriteIfImpersonating from "./middlewares/blockWriteIfImpersonating.js";
import activityLogger from "./middlewares/activityLogger.js";
import websiteTemplateRoutes from "./routes/websiteTemplateRoutes.js";
import nomadListingStatusProxyRoutes from "./routes/nomadListingStatusProxyRoutes.js";
import serviceRoutes from "./routes/serviceRoutes.js";
import leadsRoutes from "./routes/leadsRoutes.js";
import { createWebsiteLead } from "./controllers/leadsControllers.js";
import listingRoutes from "./routes/listingRoutes.js";
import verifyBusinessRoutes from "./routes/verifyBusinessRoutes.js";
import hostUserRoutes from "./routes/hostUserRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import {
  createWebsiteReview,
  getApprovedWebsiteReviews,
} from "./controllers/reviewControllers.js";
import workspaceRoutes from "./routes/workspaceRoutes.js";
import planBillingRoutes from "./routes/planBillingRoutes.js";
import organizationRoutes from "./routes/organizationRoutes.js";
import subscriptionRoutes from "./routes/subscriptionRoutes.js";
import supportTicketRoutes from "./routes/supportTicketRoutes.js";
import websiteCreditsRoutes from "./routes/websiteCreditsRoutes.js";
import { loadCreditsSettings } from "./utils/websiteCredits.js";
import visitorRoutes from "./routes/visitorRoutes.js";
import assetRoutes from "./routes/assetRoutes.js";
import meetingRoomRoutes from "./routes/meetingRoomRoutes.js";
import publicBookingRoutes from "./routes/publicBookingRoutes.js";
import masterPanelWebhookRoutes from "./routes/masterPanelWebhookRoutes.js";
import ticketRoutes from "./routes/ticketRoutes.js";
import printoutRoutes from "./routes/printoutRoutes.js";
import resourceRoutes from "./routes/resourceRoutes.js";
import cafeRoutes from "./routes/cafeRoutes.js";
import roomStayRoutes from "./routes/roomStayRoutes.js";
import plansPricingRoutes from "./routes/plansPricing.routes.js";
import tenantCompanyRoutes from "./routes/tenant-company.routes.js";
import virtualOfficeRoutes from "./routes/virtualOffice.routes.js";
import calendarRoutes from "./routes/calendarRoutes.js";
import hrRoutes from "./routes/hrRoutes.js";
import { publicRouter as recruitmentPublicRoutes } from "./routes/recruitmentRoutes.js";
import { getPublicRecruitmentJobOpenings } from "./controllers/recruitmentController.js";
import { seedSystemRoles } from "./config/seedRoles.js";
import { migrateHolidayEntryIndexes } from "./models/Holiday.js";
import { migrateAttendanceUserIndex } from "./models/Attendance.js";
import { startBookingReminderScheduler } from "./services/bookingReminderService.js";
import { startAttendanceAutoCheckoutScheduler } from "./services/attendanceService.js";
import { startTenantRentScheduler } from "./services/tenantRentService.js";
import inventoryRoutes from "./routes/inventoryRoutes.js";
import maintenanceRoutes from "./routes/maintenanceRoutes.js";
import housekeepingRoutes from "./routes/housekeepingRoutes.js";
import itRoutes from "./routes/itRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import taskTypeRoutes from "./routes/taskTypeRoutes.js";
import financeRoutes from "./routes/financeRoutes.js";
import departmentDocumentRoutes from "./routes/departmentDocumentRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import attendanceRoutes from "./routes/attendanceRoutes.js";
import leaveRoutes from "./routes/leaveRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";

const app = express();
dotenv.config();
const PORT = process.env.PORT || 5006;

// mongoose.set("bufferCommands", false);

const startServer = async () => {
  const databaseUrl = process.env.DB_URL;

  if (!databaseUrl) {
    console.error("DB_URL environment variable is missing.");
    process.exit(1);
  }

  try {
    await mongoose.connect(databaseUrl, {
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
    });

    console.log(`Connected to MongoDB: ${mongoose.connection.name}`);

    migrateHolidayEntryIndexes().catch((error) => {
      console.error("Holiday index migration error:", error?.message || error);
    });

    // The attendance migration replaces an index the build would otherwise clash with.
    migrateAttendanceUserIndex()
      .catch((error) => {
        console.error("Attendance index migration error:", error?.message || error);
      })
      .then(buildExistingIndexes)
      .catch((error) => {
        console.error("Index build error:", error?.message || error);
      });

    // Warm the cache behind the Master-Panel-controlled per-plan website
    // credit limits so the first credit check/builder read doesn't fall back
    // to the code defaults.
    loadCreditsSettings({ force: true }).catch((error) => {
      console.error(
        "Failed to warm website credit settings:",
        error?.message || error,
      );
    });

    // Run seeds without blocking the API after MongoDB is connected.
    seedSystemRoles().catch((error) => {
      console.error(
        "Seed/migration error:",
        error?.message || error
      );
    });

    // Emails external clients ~30 minutes before their booking starts.
    startBookingReminderScheduler();

    // Auto clocks-out anyone still checked in past workspace-local midnight.
    startAttendanceAutoCheckoutScheduler();

    // Materializes each month's tenant rent receivable (Billing & Payments → Tenant Rent).
    startTenantRentScheduler();

    app.listen(PORT, () => {
      console.log(`Server is running on PORT ${PORT}`);
    });
  } catch (error) {
    console.error(
      "MongoDB connection failed:",
      error?.message || error
    );

    // Let the production hosting platform restart the server.
    process.exit(1);
  }
};

mongoose.connection.on("error", (error) => {
  console.error(
    "MongoDB runtime error:",
    error?.message || error
  );
});

mongoose.connection.on("disconnected", () => {
  console.error("MongoDB disconnected");
});


app.use(cors(corsConfig));
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Records every authenticated mutating request into the shared DB so the
// master panel can show host activity. Skips public/auth/impersonated traffic.
app.use(activityLogger);

app.use("/api/auth", authRoutes);
app.post("/api/leads/create-lead", createWebsiteLead);
app.post("/api/company/create-lead", createWebsiteLead);
app.post("/api/company/createLead", createWebsiteLead);
app.post("/api/review/create-website-review", createWebsiteReview);
app.get("/api/review/public", getApprovedWebsiteReviews);
app.get("/api/editor/get-jobs/:workspaceId", getPublicRecruitmentJobOpenings);
app.use("/api/recruitment", recruitmentPublicRoutes);
app.use("/api/public/booking", publicBookingRoutes);
app.use("/api/master-panel", masterPanelWebhookRoutes);
app.use("/api/editor", verifyJwt, blockWriteIfImpersonating, websiteTemplateRoutes);
app.use("/api/nomad-listing-status", verifyJwt, blockWriteIfImpersonating, nomadListingStatusProxyRoutes);
app.use("/api/services", verifyJwt, blockWriteIfImpersonating, serviceRoutes);
app.use("/api/leads", verifyJwt, blockWriteIfImpersonating, leadsRoutes);
app.use("/api/listings", verifyJwt, blockWriteIfImpersonating, listingRoutes);
app.use("/api/verify-business", verifyJwt, blockWriteIfImpersonating, verifyBusinessRoutes);
app.use("/api/profile", verifyJwt, blockWriteIfImpersonating, hostUserRoutes);
app.use("/api/review", verifyJwt, blockWriteIfImpersonating, reviewRoutes);
app.use("/api/workspaces", verifyJwt, blockWriteIfImpersonating, workspaceRoutes);
app.use("/api/plan-billing", verifyJwt, blockWriteIfImpersonating, planBillingRoutes);
app.use("/api/organization", verifyJwt, blockWriteIfImpersonating, organizationRoutes);
app.use("/api/subscription", verifyJwt, blockWriteIfImpersonating, subscriptionRoutes);
app.use("/api/website-credits", verifyJwt, blockWriteIfImpersonating, websiteCreditsRoutes);
app.use("/api/tickets/support-tickets", verifyJwt, blockWriteIfImpersonating, supportTicketRoutes);
app.use("/api/v1/visitors", verifyJwt, blockWriteIfImpersonating, visitorRoutes);
app.use("/api/assets", verifyJwt, blockWriteIfImpersonating, assetRoutes);
app.use("/api/inventory", verifyJwt, blockWriteIfImpersonating, inventoryRoutes);
app.use("/api/housekeeping", verifyJwt, blockWriteIfImpersonating, housekeepingRoutes);
app.use("/api/maintenance", verifyJwt, blockWriteIfImpersonating, maintenanceRoutes);
app.use("/api/tasks", verifyJwt, blockWriteIfImpersonating, taskRoutes);
app.use("/api/task-types", verifyJwt, blockWriteIfImpersonating, taskTypeRoutes);
app.use("/api/finance", verifyJwt, blockWriteIfImpersonating, financeRoutes);
app.use("/api/department-documents", verifyJwt, blockWriteIfImpersonating, departmentDocumentRoutes);
app.use("/api/hr", verifyJwt, blockWriteIfImpersonating, hrRoutes);
app.use("/api/attendance", verifyJwt, blockWriteIfImpersonating, attendanceRoutes);
app.use("/api/leave-requests", verifyJwt, blockWriteIfImpersonating, leaveRoutes);
app.use("/api/it", verifyJwt, blockWriteIfImpersonating, itRoutes);
app.use("/api/meeting-rooms", verifyJwt, blockWriteIfImpersonating, meetingRoomRoutes);
app.use("/api/calendar", verifyJwt, blockWriteIfImpersonating, calendarRoutes);
app.use("/api/notifications", verifyJwt, blockWriteIfImpersonating, notificationRoutes);
app.use("/api/tickets", verifyJwt, blockWriteIfImpersonating, ticketRoutes);
app.use("/api/printouts", verifyJwt, blockWriteIfImpersonating, printoutRoutes);
app.use("/api/v1/resources", verifyJwt, blockWriteIfImpersonating, resourceRoutes);
app.use("/api/v1/cafe", verifyJwt, blockWriteIfImpersonating, cafeRoutes);
app.use("/api/v1/room-stays", verifyJwt, blockWriteIfImpersonating, roomStayRoutes);
app.use("/api/v1/pricing-packages", verifyJwt, blockWriteIfImpersonating, plansPricingRoutes);
app.use("/api/v1/tenant-companies", verifyJwt, blockWriteIfImpersonating, tenantCompanyRoutes);
app.use("/api/v1/virtual-offices", verifyJwt, blockWriteIfImpersonating, virtualOfficeRoutes);
app.use("/api/reports", verifyJwt, blockWriteIfImpersonating, reportRoutes);
app.use("/api/analytics", verifyJwt, blockWriteIfImpersonating, analyticsRoutes);

// MongoDB/Atlas caps how many collections a cluster can hold (500 on the free
// tier). When that cap is hit, any endpoint that tries to create a new
// collection fails. Return a clear message instead of the raw database text.
const isCollectionLimitError = (err: any) => {
  const message = String(err?.message || "");
  return /cannot create a new collection/i.test(message) || /already using \d+ collections/i.test(message);
};
const COLLECTION_LIMIT_MESSAGE =
  "The database has reached its collection limit, so this record cannot be saved yet. Ask the workspace administrator to remove unused collections or upgrade the database plan.";

app.use((err, req, res, next) => {
  if (isCollectionLimitError(err)) {
    return res.status(503).json({ message: COLLECTION_LIMIT_MESSAGE });
  }

  if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      message:
        "Some files are too large. Please keep images under the allowed size and try again.",
    });
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({
      message:
        "The data you're sending is too large. Please reduce the size and try again.",
    });
  }

  next(err);
});

app.use((err, req, res, next) => {
  const statusCode = err?.statusCode || err?.status || 500;
  if (isCollectionLimitError(err)) {
    console.error("Database collection limit reached:", err?.message || err);
    if (res.headersSent) return next(err);
    return res.status(503).json({ message: COLLECTION_LIMIT_MESSAGE });
  }
  if (statusCode >= 500) {
    console.error("Unhandled API error:", err?.stack || err?.message || err);
  }
  if (res.headersSent) return next(err);
  return res.status(statusCode).json({
    message: err?.message || "Internal server error",
  });
});


app.use((err, req, res, next) => {
  console.error("Unhandled API error:", err?.stack || err?.message || err);

  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err?.statusCode || err?.status || 500;

  return res.status(statusCode).json({
    message: err?.message || "Internal server error",
  });
});

startServer();
