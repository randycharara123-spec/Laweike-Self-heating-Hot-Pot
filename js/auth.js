const DEMO_SESSION_KEY = "supermart-demo-notice";

function logOut() {
  try {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
  } catch (error) {
    console.error("Could not end the demo session.", error);
    toast(`Could not log out: ${error.message}`, "error");
    return;
  }
  location.replace(location.href.split("#")[0]);
}

function initAuth() {
  if (sessionStorage.getItem(DEMO_SESSION_KEY) === "accepted") return true;
  const screen = document.createElement("div");
  screen.id = "authScreen";
  screen.className = "auth-screen";
  screen.innerHTML = `
    <div class="card auth-card">
      <h1>Smart Stock</h1>
      <p><strong data-i18n="Demo only:">Demo only:</strong> <span data-i18n="this app does not authenticate users. Data is stored in this browser and is not protected from other users of this device.">this app does not authenticate users. Data is stored in this browser and is not protected from other users of this device.</span></p>
      <button class="btn" id="enterDemoBtn" type="button" data-i18n="Continue to demo">Continue to demo</button>
    </div>`;
  document.body.appendChild(screen);
  document.getElementById("enterDemoBtn").addEventListener("click", () => {
    sessionStorage.setItem(DEMO_SESSION_KEY, "accepted");
    screen.remove();
    navigate(location.hash.slice(1) || "dashboard");
  });
  return false;
}
