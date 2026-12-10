function initAuth() {
  if (sessionStorage.getItem("supermart-session") === "active") return true;
  const screen = document.createElement("div");
  screen.id = "authScreen";
  screen.className = "auth-screen";
  screen.innerHTML = `
    <div class="card auth-card">
      <h1>SuperMart ERP</h1>
      <p>Demo workspace</p>
      <form id="demoLogin">
        <div class="field"><label for="loginName">Name</label><input id="loginName" value="Administrator" required></div>
        <div class="field"><label for="loginPassword">Password</label><input id="loginPassword" type="password" placeholder="Any password"></div>
        <button class="btn" type="submit">Enter workspace</button>
      </form>
    </div>`;
  document.body.appendChild(screen);
  document.getElementById("demoLogin").addEventListener("submit", (event) => {
    event.preventDefault();
    sessionStorage.setItem("supermart-session", "active");
    screen.remove();
    navigate(location.hash.slice(1) || "dashboard");
  });
  return false;
}
