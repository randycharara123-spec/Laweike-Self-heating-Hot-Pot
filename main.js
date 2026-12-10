const productSection = document.querySelector(
  'section[aria-labelledby="products-heading"]'
);
const customerForm = document.querySelector(
  'section[aria-labelledby="customer-heading"] form'
);

if (!productSection || !customerForm) {
  console.error("Could not find the products section or customer form.");
} else {
  const productCards = [
    ...productSection.querySelectorAll(".product-container"),
  ];

  // Add a live order total below the product cards.
  const totalDisplay = document.createElement("p");
  totalDisplay.id = "order-total";
  totalDisplay.setAttribute("aria-live", "polite");
  totalDisplay.className = "order-total";
  productSection.append(totalDisplay);

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);

  function getQuantity(card) {
    const input = card.querySelector('input[type="number"]');
    return input ? Math.max(0, Number.parseInt(input.value, 10) || 0) : 0;
  }

  function getOrderItems() {
    return productCards.map((card) => {
      const price = Number.parseFloat(card.dataset.price) || 0;

      return {
        name: card.querySelector("h3")?.textContent.trim() || "Product",
        quantity: getQuantity(card),
        unitPrice: price,
        subtotal: price * getQuantity(card),
      };
    });
  }

  function updateTotal() {
    const total = getOrderItems().reduce(
      (sum, item) => sum + item.subtotal,
      0
    );

    totalDisplay.textContent = `Order total: ${formatCurrency(total)}`;
  }

  // Recalculate whenever a product quantity changes.
  productCards.forEach((card) => {
    const quantityInput = card.querySelector('input[type="number"]');

    quantityInput?.addEventListener("input", updateTotal);
    quantityInput?.addEventListener("change", updateTotal);
  });

  updateTotal();

  customerForm.addEventListener("submit", (event) => {
    event.preventDefault();

    // Collect customer form fields.
    const customerDetails = Object.fromEntries(
      new FormData(customerForm).entries()
    );

    // Product inputs are outside the customer form, so collect them separately.
    const orderItems = getOrderItems();
    const orderTotal = orderItems.reduce(
      (sum, item) => sum + item.subtotal,
      0
    );

    const customerName = customerDetails["full-name"] || "Customer";

    // Replace this with a server request when the form is connected to a backend.
    console.log("Order submitted:", {
      customer: customerDetails,
      items: orderItems,
      total: orderTotal,
    });

    alert(
      `Thank you, ${customerName}! Your order has been received.\n` +
        `Order total: ${formatCurrency(orderTotal)}`
    );
  });
}
