const AUTH_ACCOUNT_KEY = "smart-stock-auth-account-v1";
const AUTH_SESSION_KEY = "smart-stock-auth-session-v1";
const AUTH_PASSWORD_ITERATIONS = 310000;
let AUTHENTICATED = false;

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(hex)) throw new Error("Invalid authentication data.");
  return Uint8Array.from(hex.match(/.{2}/g), (byte) => parseInt(byte, 16));
}

async function hashPassword(password, salt, iterations = AUTH_PASSWORD_ITERATIONS) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]
  );
  const result = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt,
    iterations,
    hash: "SHA-256"
  }, key, 256);
  return bytesToHex(new Uint8Array(result));
}

function readAuthAccount() {
  const saved = localStorage.getItem(AUTH_ACCOUNT_KEY);
  if (saved === null) return null;
  const account = JSON.parse(saved);
  if (
    !account || typeof account.username !== "string" ||
    typeof account.salt !== "string" || !/^[0-9a-f]{32}$/i.test(account.salt) ||
    typeof account.passwordHash !== "string" || !/^[0-9a-f]{64}$/i.test(account.passwordHash) ||
    account.iterations !== AUTH_PASSWORD_ITERATIONS
  ) {
    throw new Error("Invalid authentication data.");
  }
  return account;
}

function showAuthScreen(hasAccount, message = "", blocked = false) {
  const screen = document.createElement("div");
  screen.id = "authScreen";
  screen.className = "auth-screen";
  const title = hasAccount ? "Sign in to Smart Stock" : "Create your Smart Stock account";
  const submit = hasAccount ? "Sign In" : "Create Account";
  const passwordAutocomplete = hasAccount ? "current-password" : "new-password";
  const confirmField = hasAccount ? "" : `
      <label class="field">
        <span>Confirm password</span>
        <input name="confirmPassword" type="password" autocomplete="new-password" required>
      </label>`;
  screen.innerHTML = `
    <div class="card auth-card">
      <h1>${title}</h1>
      <p>
        Your account is stored only in this browser. This local sign-in is not server-backed security.
      </p>
      <form id="authForm">
        <label class="field">
          <span>Username</span>
          <input name="username" type="text" autocomplete="username" required>
        </label>
        <label class="field">
          <span>Password</span>
          <input name="password" type="password" autocomplete="${passwordAutocomplete}" minlength="8" required>
        </label>
        ${confirmField}
        <p id="authMessage" role="alert" aria-live="polite"></p>
        <button class="btn" type="submit">${submit}</button>
      </form>
      <nav class="resource-links" aria-label="Information and support">
        <a href="docs/privacy.html" aria-label="Privacy Policy" title="Privacy Policy" data-i18n-aria-label="Privacy Policy" data-i18n-title="Privacy Policy"><span class="resource-icon"><svg aria-hidden="true"><use href="resource-icons.svg#privacy"></use></svg></span><span class="resource-label" data-i18n="Privacy Policy">Privacy Policy</span></a>
        <a href="docs/terms.html" aria-label="Terms of Service" title="Terms of Service" data-i18n-aria-label="Terms of Service" data-i18n-title="Terms of Service"><span class="resource-icon"><svg aria-hidden="true"><use href="resource-icons.svg#terms"></use></svg></span><span class="resource-label" data-i18n="Terms of Service">Terms of Service</span></a>
        <a href="docs/support.html" aria-label="Support" title="Support" data-i18n-aria-label="Support" data-i18n-title="Support"><span class="resource-icon"><svg aria-hidden="true"><use href="resource-icons.svg#support"></use></svg></span><span class="resource-label" data-i18n="Support">Support</span></a>
        <a href="docs/white-paper.html" aria-label="White Paper" title="White Paper" data-i18n-aria-label="White Paper" data-i18n-title="White Paper"><span class="resource-icon"><svg aria-hidden="true"><use href="resource-icons.svg#white-paper"></use></svg></span><span class="resource-label" data-i18n="White Paper">White Paper</span></a>
      </nav>
    </div>`;
  document.body.appendChild(screen);
  const form = screen.querySelector("#authForm");
  const messageElement = screen.querySelector("#authMessage");
  const submitButton = form.querySelector('button[type="submit"]');
  messageElement.textContent = message;
  submitButton.disabled = blocked;
  form.querySelectorAll("input").forEach((input) => { input.disabled = blocked; });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const username = form.elements.username.value.trim();
    const password = form.elements.password.value;
    const confirmPassword = form.elements.confirmPassword?.value;
    messageElement.textContent = "";

    if (!username || !password) {
      messageElement.textContent = "Enter a username and password.";
      return;
    }
    if (password.length < 8) {
      messageElement.textContent = "Password must be at least 8 characters.";
      return;
    }
    if (!hasAccount && password !== confirmPassword) {
      messageElement.textContent = "Passwords do not match.";
      return;
    }

    submitButton.disabled = true;
    let accountCreated = false;
    try {
      if (hasAccount) {
        const account = readAuthAccount();
        const passwordHash = await hashPassword(password, hexToBytes(account.salt), account.iterations);
        if (
          account.username.toLowerCase() !== username.toLowerCase() ||
          passwordHash !== account.passwordHash
        ) {
          messageElement.textContent = "Invalid username or password.";
          return;
        }
      } else {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const account = {
          username,
          salt: bytesToHex(salt),
          passwordHash: await hashPassword(password, salt),
          iterations: AUTH_PASSWORD_ITERATIONS
        };
        localStorage.setItem(AUTH_ACCOUNT_KEY, JSON.stringify(account));
        accountCreated = true;
      }

      sessionStorage.setItem(AUTH_SESSION_KEY, "authenticated");
      AUTHENTICATED = true;
      screen.remove();
      navigate(location.hash.slice(1) || "dashboard");
    } catch (error) {
      console.error("Could not complete authentication.", error);
      if (accountCreated) {
        screen.remove();
        showAuthScreen(true, "Account created, but sign-in could not be completed. Please sign in.");
      } else {
        messageElement.textContent = "Could not complete sign-in. Check browser storage and try again.";
      }
    } finally {
      submitButton.disabled = false;
    }
  });
}

function logOut() {
  try {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch (error) {
    console.error("Could not end the session.", error);
    toast(`Could not log out: ${error.message}`, "error");
    return;
  }
  AUTHENTICATED = false;
  location.replace(location.href.split("#")[0]);
}

function initAuth() {
  try {
    const account = readAuthAccount();
    if (account && sessionStorage.getItem(AUTH_SESSION_KEY) === "authenticated") {
      AUTHENTICATED = true;
      return true;
    }
    AUTHENTICATED = false;
    showAuthScreen(Boolean(account));
  } catch (error) {
    console.error("Could not read local authentication data.", error);
    AUTHENTICATED = false;
    showAuthScreen(true, "Could not access authentication data. Check browser storage and reload.", true);
  }
  return false;
}
