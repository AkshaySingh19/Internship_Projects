const Stripe = require("stripe");
const Product = require("../models/Product");
const Order = require("../models/Order");

function getStripeClient() {
  if (!process.env.STRIPE_SECRET_KEY) {
    return null;
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

// POST /api/checkout (logged-in user)
// Receives only [{ productId, quantity }]; real prices are always read from MongoDB
async function createCheckoutSession(req, res) {
  let createdOrder = null;

  try {
    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(503).json({
        message: "Stripe is not configured yet. Add STRIPE_SECRET_KEY in server/.env.",
      });
    }

    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Your cart is empty" });
    }

    // Merge duplicate productIds and validate integer quantities
    const qtyByProduct = new Map();
    for (const entry of items) {
      const productId = String(entry?.productId || "");
      const quantity = parseInt(entry?.quantity, 10);
      if (!productId || !Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ message: "Invalid cart item or quantity" });
      }
      qtyByProduct.set(productId, (qtyByProduct.get(productId) || 0) + quantity);
    }

    const productIds = Array.from(qtyByProduct.keys());
    const dbProducts = await Product.find({ _id: { $in: productIds } });
    const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

    const orderItems = [];
    const lineItems = [];
    let total = 0;

    for (const [productId, quantity] of qtyByProduct.entries()) {
      const product = productMap.get(productId);
      if (!product) {
        return res.status(404).json({ message: "One or more products were not found" });
      }
      if (product.stock < quantity) {
        return res.status(400).json({
          message: `Not enough stock for "${product.name}" (available: ${product.stock})`,
        });
      }

      const unitPrice = Number(product.price);
      total += unitPrice * quantity;

      orderItems.push({
        product: product._id,
        name: product.name,
        price: unitPrice,
        quantity,
        image: product.image || "",
      });

      lineItems.push({
        price_data: {
          currency: "usd",
          product_data: {
            name: product.name,
            description: product.description.slice(0, 200),
          },
          unit_amount: Math.round(unitPrice * 100),
        },
        quantity,
      });
    }

    total = Math.round(total * 100) / 100;

    // Create unpaid order first so the webhook can mark it paid reliably
    createdOrder = await Order.create({
      user: req.user._id,
      items: orderItems,
      total,
      status: "pending",
      paid: false,
    });

    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: lineItems,
      customer_email: req.user.email,
      metadata: {
        orderId: createdOrder._id.toString(),
        userId: req.user._id.toString(),
      },
      success_url: `${clientUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/cart`,
    });

    createdOrder.stripeSessionId = session.id;
    await createdOrder.save();

    return res.json({ url: session.url, orderId: createdOrder._id });
  } catch (err) {
    if (createdOrder) {
      await Order.findByIdAndDelete(createdOrder._id).catch(() => {});
    }
    console.error("Checkout error:", err.message);
    return res.status(500).json({ message: "Failed to create Stripe checkout session" });
  }
}

// POST /api/webhook (raw body required for Stripe signature verification)
async function handleStripeWebhook(req, res) {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripe || !webhookSecret) {
    return res.status(503).send("Stripe webhook secret is not configured");
  }

  const signature = req.headers["stripe-signature"];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;

    const order = orderId
      ? await Order.findById(orderId)
      : await Order.findOne({ stripeSessionId: session.id });

    if (order && !order.paid) {
      order.paid = true;
      order.status = "processing";
      await order.save();

      // Reduce product stock after confirmed payment
      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.product, {
          $inc: { stock: -item.quantity },
        });
      }
    }
  }

  return res.json({ received: true });
}

// GET /api/orders/mine
async function getMyOrders(req, res) {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    return res.json({ orders });
  } catch (err) {
    console.error("Get my orders error:", err.message);
    return res.status(500).json({ message: "Failed to load orders" });
  }
}

// GET /api/orders/session/:sessionId
async function getOrderBySession(req, res) {
  try {
    const order = await Order.findOne({
      stripeSessionId: req.params.sessionId,
      user: req.user._id,
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    return res.json({ order });
  } catch (err) {
    console.error("Get order by session error:", err.message);
    return res.status(500).json({ message: "Failed to load order details" });
  }
}

module.exports = {
  createCheckoutSession,
  handleStripeWebhook,
  getMyOrders,
  getOrderBySession,
};
