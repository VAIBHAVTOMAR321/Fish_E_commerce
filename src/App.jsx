
import React, { useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  Navigate,
} from "react-router-dom";

import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "./styles/global.css";


// Public Pages
import Home from "./pages/Home";
import Shop from "./pages/Shop";
import Categories from "./pages/Categories";
import About from "./pages/About";
import Contact from "./pages/Contact";
import ProductDetails from "./pages/ProductDetails";
import Cart from "./pages/Cart";

// Common Components
import Navbar from "./components/Navbar/Navbar";
import Footer from "./components/Footer/Footer";

// Dashboard
import DashboardLayout from "./layouts/DashboardLayout";
import Overview from "./dashboards/Overview";
import Listings from "./pages/Listings";
import Negotiations from "./pages/Negotiations";
import Deliveries from "./pages/Deliveries";
import People from "./pages/People";
import Reports from "./pages/Reports";
import Payments from "./pages/Payments";
import Orders from "./pages/Orders";
import ContactRequests from "./pages/ContactRequests";
import AdminDashBoard from "./admin_login/AdminDashBoard";
import FarmarDashBoard from "./farmer_login/FarmarDashBoard";
import InventoryDashBoard from "./Inventory_manager/InventoryDashBoard";
import FishBuyerDashBoard from "./fish_buyer/FishBuyerDashBoard";
import DeliveryDashBoard from "./components/delivery_login/DeliveryDashBoard";
import DistrictDashBoard from "./district_login/DistrictDashBoard";
import FarmerDetails from "./admin_login/FarmerDetails";
import AddFishListing from "./admin_login/fish_listing/AddfishListing";
import InventoryFarmerStock from "./Inventory_manager/InventoryFarmerStock";
import InventoryFarmers from "./Inventory_manager/InventoryFarmers";
import InventoryOrders from "./Inventory_manager/InventoryOrders";
import FarmerFishStock from "./admin_login/fish_listing/FarmerFishStock";
import HomeDetails from "./admin_login/fish_listing/HomeDetails";
import FishPrices from "./admin_login/fish_listing/FishPrices";
import VehicleRegistration from "./admin_login/fish_listing/VehicleRegistration";
import DeliveryOrders from "./components/delivery_login/DeliveryOrders";
import FishBuyerDelivery from "./components/delivery_login/FishBuyerDelivery";
import InventoryMarketOrders from "./Inventory_manager/InventoryMarketOrders";
import AddCard from "./fish_buyer/AddCard";
import FishBuyerOrders from "./fish_buyer/FishBuyerOrders";
import AdminInventoryOrderHistory from "./admin_login/AdminInventoryOrderHistory";
import AdminMarketOrderHistory from "./admin_login/AdminMarketOrderHistory";


function App() {
  return (
    <Router basename="/fisheriesecommerce">
      <AppContent />
    </Router>
  );
}


function AppContent() {

  const location = useLocation();

  // Scroll to Top
  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  }, [location.pathname]);


  // Hide Navbar
  const hiddenNavbarPaths = new Set([
    "/app",
    "/app/listings",
    "/app/negotiations",
    "/app/deliveries",
    "/app/payments",
    "/app/people",
    "/app/reports",
    "/app/orders",
    "/app/contact-requests",
    "/AdminDashBoard",
    "/FarmarDashBoard",
    "/InventoryDashBoard",
    "/FishBuyerDashBoard",
    "/DeliveryDashBoard",
    "/DistrictDashBoard",
    "/FarmerDetails",
    "/AddFishListing",
    "/InventoryFarmers",
    "/InventoryFarmerStock",
    "/InventoryOrders",
    "/FarmerFishStock",
    "/HomeDetails",
    "/FishPrices",
    "/VehicleRegistration",
    "/DeliveryOrders",
    "/FishBuyerDelivery",
    "/InventoryMarketOrders",
    "/FishBuyerOrders",
    "/AdminInventoryOrderHistory",
    "/AdminMarketOrderHistory",
    "/AddCard"
  ]);


  // Hide Footer
  const hiddenFooterPaths = new Set([
    "/app",
    "/app/listings",
    "/app/negotiations",
    "/app/deliveries",
    "/app/payments",
    "/app/people",
    "/app/reports",
    "/app/orders",
    "/app/contact-requests",
    "/AdminDashBoard",
    "/FarmarDashBoard",
    "/InventoryDashBoard",
    "/FishBuyerDashBoard",
    "/DeliveryDashBoard",
    "/DistrictDashBoard",
    "/FarmerDetails",
    "/AddFishListing",
    "/InventoryFarmers",
    "/InventoryFarmerStock",
    "/InventoryOrders",
    "/FarmerFishStock",
    "/HomeDetails",
    "/FishPrices",
    "/VehicleRegistration",
    "/DeliveryOrders",
    "/FishBuyerDelivery",
    "/InventoryMarketOrders",
    "/FishBuyerOrders",
    "/AdminInventoryOrderHistory",
    "/AdminMarketOrderHistory",
    "/AddCard"
  ]);


  const shouldHideNavbar = hiddenNavbarPaths.has(location.pathname);
  const shouldHideFooter = hiddenFooterPaths.has(location.pathname);


  return (
    <>

      {/* Navbar */}
      {!shouldHideNavbar && <Navbar />}


      {/* All Routes */}
      <Routes>

        {/* Public Pages */}
        <Route path="/" element={<Home />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/product/:slug" element={<ProductDetails />} />
        <Route path="/cart" element={<Cart />} />

        {/* Admin Dashboard */}
        <Route path="/AdminDashBoard" element={<AdminDashBoard />} />
        <Route path="/FarmarDashBoard" element={<FarmarDashBoard />} />
        <Route path="/InventoryDashBoard" element={<InventoryDashBoard />} />
        <Route path="/FishBuyerDashBoard" element={<FishBuyerDashBoard />} />
        <Route path="/DeliveryDashBoard" element={<DeliveryDashBoard />} />
        <Route path="/DistrictDashBoard" element={<DistrictDashBoard />} />
        <Route path="/FarmerDetails" element={<FarmerDetails />} />
        <Route path="/AddFishListing" element={<AddFishListing />} />
        <Route path="/InventoryFarmers" element={<InventoryFarmers />} />
        <Route path="/InventoryFarmerStock" element={<InventoryFarmerStock />} />
        <Route path="/InventoryOrders" element={<InventoryOrders />} />
        <Route path="/FarmerFishStock" element={<FarmerFishStock />} />
        <Route path="/HomeDetails" element={<HomeDetails />} />
        <Route path="/FishPrices" element={<FishPrices />} />
        <Route path="/VehicleRegistration" element={<VehicleRegistration />} />
        <Route path="/DeliveryOrders" element={<DeliveryOrders />} />
        <Route path="/FishBuyerDelivery" element={<FishBuyerDelivery />} />
        <Route path="/InventoryMarketOrders" element={<InventoryMarketOrders />} />
        <Route path="/FishBuyerOrders" element={<FishBuyerOrders />} />
        <Route path="/AdminInventoryOrderHistory" element={<AdminInventoryOrderHistory />} />
        <Route path="/AdminMarketOrderHistory" element={<AdminMarketOrderHistory />} />
        <Route path="/AddCard" element={<AddCard />} />
        
        {/* Dashboard Routes */}
        <Route path="/app" element={<DashboardLayout />}>
          <Route index element={<Overview />} />
          <Route path="listings" element={<Listings />} />
          <Route path="negotiations" element={<Negotiations />} />
          <Route path="deliveries" element={<Deliveries />} />
          <Route path="payments" element={<Payments />} />
          <Route path="people" element={<People />} />
          <Route path="reports" element={<Reports />} />
          <Route path="orders" element={<Orders />} />
          <Route path="contact-requests" element={<ContactRequests />} />
        </Route>


        {/* Not Found */}
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>


      {/* Footer */}
      {!shouldHideFooter && <Footer />}

    </>
  );
}

export default App;
