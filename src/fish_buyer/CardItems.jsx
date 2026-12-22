import React, { useState, useEffect, useCallback } from "react";
import { Modal, Button, Table, Alert, Form, Spinner, Badge } from "react-bootstrap";
import { apiClient } from "../api";
import { useAuth } from "../auth_contax/AuthContax";

const CART_ENDPOINT = "customer-cart/";
const ORDERS_ENDPOINT = "customer-orders/";

const unwrapList = (payload) => {
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload)) return payload;
  return [];
};

function CardItems({
  show,
  onClose,
  cartItems = [],
  onCartChange = () => {},
  onOrderSuccess = () => {},
}) {
  const { user } = useAuth();

  const [items, setItems] = useState(cartItems);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deliveryAddress, setDeliveryAddress] = useState(
    user?.delivery_address || "Doiwala, Dehradun, Uttarakhand"
  );
  const [district, setDistrict] = useState(user?.district || "Dehradun");

  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [placedOrder, setPlacedOrder] = useState(null);

  const authConfig = useCallback(
    (extra = {}) => ({
      withCredentials: true,
      headers: {
        Accept: "application/json",
        ...extra,
      },
    }),
    []
  );

  const fetchCart = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get(CART_ENDPOINT, authConfig());
      const list = unwrapList(response?.data);
      setItems(list);
      onCartChange(list);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.message ||
        "Failed to load customer cart.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [authConfig, onCartChange]);

  useEffect(() => {
    if (show) {
      setError("");
      setSuccess("");
      setPlacedOrder(null);
      setSelectedIds([]);
      if (user?.delivery_address) setDeliveryAddress(user.delivery_address);
      if (user?.district) setDistrict(user.district);
      fetchCart();
    }
  }, [show, fetchCart, user]);

  useEffect(() => {
    if (Array.isArray(cartItems)) {
      setItems(cartItems);
    }
  }, [cartItems]);

  const toggleSelectItem = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  };

  const handleDeleteSingle = async (item) => {
    setError("");
    setSuccess("");
    setDeletingId(item.id);
    try {
      const payload = {
        id: item.id,
        fish_name: item.fish_name,
        fish_type: item.fish_type || item.fish_size || "Standard",
        quantity_kg: Number(item.quantity_kg || 0).toFixed(2),
        unit_price: Number(item.unit_price || 0).toFixed(2),
      };

      await apiClient.delete(CART_ENDPOINT, {
        ...authConfig({ "Content-Type": "application/json" }),
        data: payload,
      });

      const remaining = items.filter((row) => row.id !== item.id);
      setItems(remaining);
      setSelectedIds((prev) => prev.filter((id) => id !== item.id));
      onCartChange(remaining);
      setSuccess(`Removed ${item.fish_name} from basket.`);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.message ||
        "Failed to delete item from cart.";
      setError(msg);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    setError("");
    setSuccess("");
    setBulkDeleting(true);
    try {
      await apiClient.delete(CART_ENDPOINT, {
        ...authConfig({ "Content-Type": "application/json" }),
        data: { cart_ids: selectedIds },
      });

      const remaining = items.filter((row) => !selectedIds.includes(row.id));
      setItems(remaining);
      setSelectedIds([]);
      onCartChange(remaining);
      setSuccess("Selected basket items removed.");
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.message ||
        "Failed to delete selected items.";
      setError(msg);
    } finally {
      setBulkDeleting(false);
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setPlacedOrder(null);

    if (!deliveryAddress.trim() || !district.trim()) {
      setError("Please enter both delivery address and district.");
      return;
    }

    setPlacingOrder(true);
    try {
      const response = await apiClient.post(
        ORDERS_ENDPOINT,
        {
          delivery_address: deliveryAddress.trim(),
          district: district.trim(),
        },
        authConfig({ "Content-Type": "application/json" })
      );

      const resData = response?.data ?? null;
      if (resData?.status === false) {
        throw new Error(resData?.message || "Failed to place order.");
      }

      const orderInfo = resData?.data || resData;
      setPlacedOrder(orderInfo);
      setSuccess(resData?.message || "Order placed successfully");
      setItems([]);
      setSelectedIds([]);
      onCartChange([]);
      onOrderSuccess(orderInfo);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.message ||
        "Unable to place order.";
      setError(msg);
    } finally {
      setPlacingOrder(false);
    }
  };

  const estimatedTotal = items.reduce((sum, row) => {
    const qty = Number(row.quantity_kg) || 0;
    const price = Number(row.unit_price) || 0;
    return sum + qty * price;
  }, 0);

  return (
    <Modal show={show} onHide={onClose} size="lg" centered>
      <Modal.Header closeButton>
        <Modal.Title>
          Buyer Basket{" "}
          <Badge bg="primary" className="ms-2">
            {items.length} item(s)
          </Badge>
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {error && (
          <Alert variant="danger" dismissible onClose={() => setError("")}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert variant="success" dismissible onClose={() => setSuccess("")}>
            {success}
          </Alert>
        )}

        {placedOrder && (
          <Alert variant="info" className="mb-3">
            <div>
              <strong>Order ID:</strong> {placedOrder.order_id || placedOrder.id}
            </div>
            <div>
              <strong>Status:</strong> {placedOrder.order_status || "Pending"} ·{" "}
              <strong>Total:</strong> ₹{placedOrder.total_amount}
            </div>
            <div>
              <strong>Delivery:</strong> {placedOrder.delivery_address} (
              {placedOrder.district})
            </div>
          </Alert>
        )}

        {loading ? (
          <div className="text-center py-4">
            <Spinner animation="border" size="sm" className="me-2" />
            Loading cart items...
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-4 text-muted">
            Your basket is currently empty.
          </div>
        ) : (
          <>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <small className="text-muted">
                Estimated Total: <strong>₹{estimatedTotal.toFixed(2)}</strong>
              </small>
              {selectedIds.length > 0 && (
                <Button
                  variant="outline-danger"
                  size="sm"
                  disabled={bulkDeleting}
                  onClick={handleDeleteSelected}
                >
                  {bulkDeleting
                    ? "Removing..."
                    : `Delete Selected (${selectedIds.length})`}
                </Button>
              )}
            </div>

            <div className="table-responsive mb-4">
              <Table bordered hover size="sm" className="align-middle mb-0">
                <thead>
                  <tr>
                    <th style={{ width: "36px" }}>
                      <Form.Check
                        type="checkbox"
                        checked={
                          items.length > 0 && selectedIds.length === items.length
                        }
                        onChange={(e) =>
                          setSelectedIds(
                            e.target.checked ? items.map((row) => row.id) : []
                          )
                        }
                        aria-label="Select all cart items"
                      />
                    </th>
                    <th>Fish Name</th>
                    <th>Type</th>
                    <th>Qty (kg)</th>
                    <th>Unit Price</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <Form.Check
                          type="checkbox"
                          checked={selectedIds.includes(row.id)}
                          onChange={() => toggleSelectItem(row.id)}
                          aria-label={`Select ${row.fish_name}`}
                        />
                      </td>
                      <td>{row.fish_name}</td>
                      <td>{row.fish_type || "—"}</td>
                      <td>{Number(row.quantity_kg || 0).toFixed(2)}</td>
                      <td>₹{Number(row.unit_price || 0).toFixed(2)}</td>
                      <td>
                        <Button
                          variant="outline-danger"
                          size="sm"
                          disabled={deletingId === row.id}
                          onClick={() => handleDeleteSingle(row)}
                        >
                          {deletingId === row.id ? "Deleting..." : "Delete"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <Form onSubmit={handlePlaceOrder} className="border-top pt-3">
              <h6 className="mb-3">Place Order</h6>
              <Form.Group className="mb-2">
                <Form.Label>Delivery Address</Form.Label>
                <Form.Control
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Doiwala, Dehradun, Uttarakhand"
                  required
                />
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>District</Form.Label>
                <Form.Control
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="Dehradun"
                  required
                />
              </Form.Group>

              <div className="d-flex justify-content-end gap-2">
                <Button variant="secondary" onClick={onClose} disabled={placingOrder}>
                  Close
                </Button>
                <Button type="submit" variant="success" disabled={placingOrder}>
                  {placingOrder ? "Placing Order..." : "Place Order"}
                </Button>
              </div>
            </Form>
          </>
        )}
      </Modal.Body>
    </Modal>
  );
}

export default CardItems;