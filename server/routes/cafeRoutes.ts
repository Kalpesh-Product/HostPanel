import express from "express";
import {
    billCafeOrder,
    bulkCreateCafeMenuItems,
    createCafeMenuItem,
    createCafeOrder,
    createCafeCategory,
    createCafeReservation,
    createCafeTable,
    deleteCafeCategory,
    deleteCafeMenuItem,
    getCafeAnalytics,
    getCafeSettings,
    listCafeReservations,
    seatCafeReservation,
    updateCafeOrderRound,
    updateCafeReservationStatus,
    updateCafeSettings,
    updateCafeOrderDetails,
    updateCafeOrderRoundItem,
    deleteCafeTable,
    listCafeCategories,
    listCafeMenuItems,
    listCafeOrders,
    listCafeTables,
    updateCafeMenuItem,
    updateCafeOrderStatus,
    updateCafeTable,
} from "../controllers/cafeController.js";
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = express.Router();

// Module locks: at least one of these must be switched on.
const cafe = requireModuleInSessionUnit("cafe-management", "cafe-orders");
const cafeManagement = requireModuleInSessionUnit("cafe-management");
const cafeOrBookings = requireModuleInSessionUnit("bookings", "cafe-management", "cafe-orders");
const cafeTables = requireModuleInSessionUnit("cafe-management", "cafe-orders", "sales-architecture");
const cafeOrders = requireModuleInSessionUnit("cafe-orders");
const cafeOrderRounds = requireModuleInSessionUnit("bookings", "cafe-management", "cafe-orders", "sales-architecture");

router.get("/menu-items", cafe, listCafeMenuItems);
router.post("/menu-items", cafeManagement, createCafeMenuItem);
router.post("/menu-items/bulk", cafeManagement, bulkCreateCafeMenuItems);
router.patch("/menu-items/:itemId", cafeManagement, updateCafeMenuItem);
router.delete("/menu-items/:itemId", cafeManagement, deleteCafeMenuItem);
router.get("/categories", cafeManagement, listCafeCategories);
router.post("/categories", cafeManagement, createCafeCategory);
router.delete("/categories/:categoryId", cafeManagement, deleteCafeCategory);
router.get("/tables", cafeTables, listCafeTables);
router.post("/tables", cafeManagement, createCafeTable);
router.patch("/tables/:tableId", cafeManagement, updateCafeTable);
router.delete("/tables/:tableId", cafeManagement, deleteCafeTable);
router.get("/orders", cafeOrBookings, listCafeOrders);
router.post("/orders", cafeOrders, createCafeOrder);
router.patch("/orders/:orderId/status", cafe, updateCafeOrderStatus);
router.patch("/orders/:orderId/details", cafeOrders, updateCafeOrderDetails);
router.patch("/orders/:orderId/rounds/:roundNumber", cafeOrderRounds, updateCafeOrderRound);
router.patch("/orders/:orderId/rounds/:roundNumber/items/:menuItemId", cafe, updateCafeOrderRoundItem);
router.patch("/orders/:orderId/bill", cafe, billCafeOrder);
router.get("/analytics", cafe, getCafeAnalytics);
router.get("/settings", getCafeSettings);
router.put("/settings", updateCafeSettings);
router.get("/reservations", cafe, listCafeReservations);
router.post("/reservations", cafe, createCafeReservation);
router.patch("/reservations/:reservationId/seat", cafe, seatCafeReservation);
router.patch("/reservations/:reservationId/status", cafe, updateCafeReservationStatus);

export default router;
