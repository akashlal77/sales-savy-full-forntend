import React, { useEffect, useState } from "react";
import "./CartPage.css";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { useNavigate } from "react-router-dom";

const CartPage = () => {
  const [cartItems, setCartItems] = useState([]);
  const [username, setUsername] = useState("");
  const navigate = useNavigate();

  // Fetch cart items on mount
  useEffect(() => {
    const fetchCartItems = async () => {
      try {
        const response = await fetch("/api/cart/items", {
          credentials: "include",
        });
        if (!response.ok) throw new Error("Failed to fetch cart items");

        const data = await response.json();
        console.log("Fetched cart data:", data);

        const items = data?.cart?.products?.map((item) => ({
          product_id: item.product_id,
          name: item.name,
          description: item.description,
          image_url: item.image_url,
          quantity: Number(item.quantity) || 1,
          price_per_unit: Number(item.price_per_unit) || 0,
          total_price: Number(item.total_price) || 0,
        })) || [];

        setCartItems(items);
        setUsername(data?.username || "");
      } catch (error) {
        console.error("Error fetching cart items:", error);
      }
    };

    fetchCartItems();
  }, []);

  // Subtotal calculation
  const subtotal = cartItems.reduce((acc, item) => acc + item.total_price, 0);
  const totalProducts = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const shipping = 5.0 * 74; // Hardcoded shipping

  // Remove item
  const handleRemoveItem = async (productId) => {
    setCartItems((prev) => prev.filter((item) => item.product_id !== productId));
    try {
      await fetch("/api/cart/delete", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, productId }),
      });
    } catch (err) {
      console.error(err);
    }
  };

  // Update quantity
  const handleQuantityChange = async (productId, newQuantity) => {
    if (newQuantity <= 0) {
      handleRemoveItem(productId);
      return;
    }

    setCartItems((prev) =>
      prev.map((item) =>
        item.product_id === productId
          ? { ...item, quantity: newQuantity, total_price: item.price_per_unit * newQuantity }
          : item
      )
    );

    try {
      await fetch("/api/cart/update", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, productId, quantity: newQuantity }),
      });
    } catch (err) {
      console.error(err);
    }
  };

  // Checkout with Razorpay
  const handleCheckout = async () => {
    try {
      const requestBody = {
        totalAmount: subtotal,
        cartItems: cartItems.map((item) => ({
          productId: item.product_id,
          quantity: item.quantity,
          price: item.price_per_unit,
        })),
      };

      // Create Razorpay order
      const response = await fetch("/api/payment/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) throw new Error(await response.text());
      const data = await response.json(); // Expect { order_id: "order_ABC123" }

      const totalInPaise = Math.round(subtotal * 100); // integer in paise

      const options = {
        key: "rzp_test_RIjNJjPF8tMPzC",
        amount: totalInPaise,
        currency: "INR",
        name: "SalesSavvy",
        description: "Test Transaction",
        order_id: data.order_id,
        handler: async function (res) {
          console.log("Razorpay Response:", res);

          try {
            const verifyResponse = await fetch("/api/payment/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({
                 razorpay_order_id: res.razorpay_order_id,
                 razorpay_payment_id: res.razorpay_payment_id,
                 razorpay_signature: res.razorpay_signature,
            }),
            });

            if (verifyResponse.ok) {
              alert("Payment verified successfully!");
              navigate("/customerhome");
            } else {
              const result = await verifyResponse.text();
              alert("Payment verification failed: " + result);
            }
          } catch (err) {
            console.error(err);
            alert("Payment verification failed. Please try again.");
          }
        },
        prefill: { name: username, email: "test@example.com", contact: "9999999999" },
        theme: { color: "#3399cc" },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error(err);
      alert("Payment failed. Please check console for details.");
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="cart-page empty">
        <h2>Your Cart is Empty</h2>
        <p>Add some items to get started!</p>
      </div>
    );
  }

  return (
    <div style={{ width: "100vw" }}>
      <Header cartCount={totalProducts} username={username} />
      <div className="cart-container">
        <div className="cart-page">
          <a href="#" className="back-button">← Shopping Continue</a>
          <div className="cart-header">
            <h2>Shopping Cart</h2>
            <p>You have {cartItems.length} items in your cart</p>
          </div>

          <div className="cart-items">
            {cartItems.map((item) => (
              <div key={item.product_id} className="cart-item">
                <img src={item.image_url || "https://via.placeholder.com/80"} alt={item.name} />
                <div className="item-details">
                  <div className="item-info">
                    <h3>{item.name}</h3>
                    <p>{item.description}</p>
                  </div>
                  <div className="item-actions">
                    <div className="quantity-controls">
                      <button onClick={() => handleQuantityChange(item.product_id, item.quantity - 1)}>-</button>
                      <span>{item.quantity}</span>
                      <button onClick={() => handleQuantityChange(item.product_id, item.quantity + 1)}>+</button>
                    </div>
                    <span className="price">₹{item.total_price.toFixed(2)}</span>
                    <button className="remove-btn" onClick={() => handleRemoveItem(item.product_id)}>🗑️</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="checkout-section">
          <h2>Order Summary</h2>
          <div className="checkout-summary">
            <div className="summary-row">
              <span>Subtotal</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            <div className="summary-row">
              <span>Shipping</span>
              <span>₹{shipping.toFixed(2)}</span>
            </div>
            <div className="summary-row">
              <span>Total Products</span>
              <span>{totalProducts}</span>
            </div>
            <div className="summary-row total">
              <span>Total</span>
              <span>₹{(subtotal + shipping).toFixed(2)}</span>
            </div>
            <button className="checkout-button" onClick={handleCheckout}>Proceed to Checkout</button>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default CartPage;

