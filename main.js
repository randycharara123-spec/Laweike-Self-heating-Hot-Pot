const productCards = document.querySelectorAll(".product-card");
const deliveryForm = document.querySelector("form");
const productSection = document.querySelector(".product-grid")?.parentElement;

const formatPrice = (amount) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(amount);

function getQuantity(input) {
  const minimum = Number(input.min) || 0;
  const quantity = Number.parseInt(input.value, 10);

  return Math.max(minimum, Number.isNaN(quantity) ? minimum : quantity);
}

function getOrderItems() {
  return [...productCards].map((card) => {
    const input = card.querySelector('input[type="number"]');
    const unitPrice = Number.parseFloat(card.dataset.price) || 0;
    const quantity = input ? getQuantity(input) : 0;

    return {
      name: card.querySelector("h2")?.textContent.trim() || "Product",
      quantity,
      unitPrice,
      subtotal: Math.round(unitPrice * 100) * quantity
    };
  });
}

function updateOrderTotal() {
  const totalInCents = getOrderItems().reduce(
    (total, item) => total + item.subtotal,
    0
  );

  totalDisplay.textContent = `Order total: ${formatPrice(totalInCents / 100)}`;
}

const totalDisplay = document.createElement("p");
totalDisplay.id = "order-total";
totalDisplay.setAttribute("aria-live", "polite");

if (productSection) {
  productSection.append(totalDisplay);
}

function addQuantityControls(card) {
  const input = card.querySelector('input[type="number"]');
  if (!input) return;

  input.min = input.min || "0";
  input.step = "1";

  const controls = document.createElement("div");
  controls.className = "quantity-controls";

  const minusButton = document.createElement("button");
  minusButton.type = "button";
  minusButton.textContent = "−";
  minusButton.setAttribute("aria-label", `Decrease ${input.name}`);

  const plusButton = document.createElement("button");
  plusButton.type = "button";
  plusButton.textContent = "+";
  plusButton.setAttribute("aria-label", `Increase ${input.name}`);

  // Place the controls around the existing input.
  input.parentNode.insertBefore(controls, input);
  controls.append(minusButton, input, plusButton);

  function changeQuantity(amount) {
    const currentQuantity = getQuantity(input);
    const minimum = Number(input.min) || 0;

    input.value = Math.max(minimum, currentQuantity + amount);
    updateOrderTotal();
  }

  minusButton.addEventListener("click", () => changeQuantity(-1));
  plusButton.addEventListener("click", () => changeQuantity(1));

  input.addEventListener("input", updateOrderTotal);
  input.addEventListener("change", () => {
    input.value = getQuantity(input);
    updateOrderTotal();
  });
}

productCards.forEach((card) => {
  addQuantityControls(card);

  const price = Number.parseFloat(card.dataset.price);
  if (Number.isFinite(price)) {
    const priceLabel = document.createElement("p");
    priceLabel.className = "product-price";
    priceLabel.textContent = `Price: ${formatPrice(price)}`;
    card.append(priceLabel);
  } else {
    console.warn("Add a valid data-price attribute to this product card:", card);
  }
});

updateOrderTotal();

deliveryForm?.addEventListener("submit", (event) => {
  event.preventDefault();

  const customer = Object.fromEntries(new FormData(deliveryForm).entries());
  const selectedItems = getOrderItems().filter((item) => item.quantity > 0);
  const totalInCents = selectedItems.reduce(
    (total, item) => total + item.subtotal,
    0
  );

  if (selectedItems.length === 0) {
    alert("Please select at least one product before placing your order.");
    return;
  }

  const itemSummary = selectedItems
    .map(
      (item) =>
        `${item.name} × ${item.quantity} — ${formatPrice(item.subtotal / 100)}`
    )
    .join("\n");

  const address = [
    customer.street,
    customer.city,
    customer.region,
    customer["postal-code"],
    customer.country
  ]
    .filter(Boolean)
    .join(", ");

  alert(
    `Thank you, ${customer["full-name"]}! Your order is confirmed.\n\n` +
      `Email: ${customer.email}\n` +
      `Phone: ${customer.phone}\n` +
      `Delivery address: ${address}\n\n` +
      `Order:\n${itemSummary}\n\n` +
      `Total: ${formatPrice(totalInCents / 100)}`
  );
});
