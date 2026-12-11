function initAuth() {
  if (sessionStorage.getItem("supermart-demo-notice") === "accepted") return true;
  const screen = document.createElement("div");
  screen.id = "authScreen";
  screen.className = "auth-screen";
  screen.innerHTML = `
    <div class="card auth-card">
      <h1>SuperMart ERP</h1>
      <p><strong>Demo only:</strong> this app does not authenticate users. Data is stored in this browser and is not protected from other users of this device.</p>
      <button class="btn" id="enterDemoBtn" type="button">Continue to demo</button>
    </div>`;
  document.body.appendChild(screen);
  document.getElementById("enterDemoBtn").addEventListener("click", () => {
    sessionStorage.setItem("supermart-demo-notice", "accepted");
    screen.remove();
    navigate(location.hash.slice(1) || "dashboard");
  });
  return false;
}
