/* =========================================================
   ATM Management System - JavaScript Logic
   ========================================================= */

(() => {
  const STORAGE_KEY = "atm_management_accounts_v1";
  const MAX_FAILED_PIN_ATTEMPTS = 3;
  const STARTING_ACCOUNT_NUMBER = 1001;

  // Application state
  let accounts = loadAccounts();
  let currentAccountNumber = null;
  let isBalanceHidden = false;

  // DOM elements
  const authView = document.getElementById("authView");
  const dashboardView = document.getElementById("dashboardView");
  const statusBanner = document.getElementById("statusBanner");

  const loginTabBtn = document.getElementById("loginTabBtn");
  const registerTabBtn = document.getElementById("registerTabBtn");
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");

  const loginAccountNumberInput = document.getElementById("loginAccountNumber");
  const loginPinInput = document.getElementById("loginPin");
  const toggleLoginPinBtn = document.getElementById("toggleLoginPinBtn");

  const registerNameInput = document.getElementById("registerName");
  const registerPinInput = document.getElementById("registerPin");
  const registerDepositInput = document.getElementById("registerDeposit");

  const accountsOverview = document.getElementById("accountsOverview");
  const resetDemoBtn = document.getElementById("resetDemoBtn");
  const logoutBtn = document.getElementById("logoutBtn");

  const dashHolderName = document.getElementById("dashHolderName");
  const dashAccountNumber = document.getElementById("dashAccountNumber");
  const dashBalance = document.getElementById("dashBalance");
  const toggleBalanceBtn = document.getElementById("toggleBalanceBtn");

  const depositForm = document.getElementById("depositForm");
  const depositAmountInput = document.getElementById("depositAmount");
  const withdrawForm = document.getElementById("withdrawForm");
  const withdrawAmountInput = document.getElementById("withdrawAmount");

  const txFilter = document.getElementById("txFilter");
  const txTableBody = document.getElementById("txTableBody");
  const emptyTxMessage = document.getElementById("emptyTxMessage");

  const detailAccountNumber = document.getElementById("detailAccountNumber");
  const detailHolderName = document.getElementById("detailHolderName");
  const detailCreatedAt = document.getElementById("detailCreatedAt");
  const changePinForm = document.getElementById("changePinForm");
  const currentPinInput = document.getElementById("currentPin");
  const newPinInput = document.getElementById("newPin");

  // ---------------------------------------------------------
  // Helpers: Formatting, Validation & Storage
  // ---------------------------------------------------------

  function roundMoney(value) {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  }

  function formatCurrency(amount) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
  }

  function formatDateTime(isoString) {
    return new Date(isoString).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function isValidPin(pin) {
    return /^\d{4}$/.test(pin);
  }

  function createSampleAccounts() {
    const now = new Date().toISOString();
    return [
      {
        accountNumber: "1001",
        holderName: "Alice Johnson",
        pin: "1234",
        balance: 1500.0,
        isLocked: false,
        failedPinAttempts: 0,
        createdAt: now,
        transactions: [
          {
            id: generateTxId(),
            timestamp: now,
            type: "Initial Deposit",
            amount: 1500.0,
            balanceAfter: 1500.0,
          },
        ],
      },
      {
        accountNumber: "1002",
        holderName: "Bob Smith",
        pin: "5678",
        balance: 750.0,
        isLocked: false,
        failedPinAttempts: 0,
        createdAt: now,
        transactions: [
          {
            id: generateTxId(),
            timestamp: now,
            type: "Initial Deposit",
            amount: 750.0,
            balanceAfter: 750.0,
          },
        ],
      },
    ];
  }

  function loadAccounts() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback if localStorage is unavailable or malformed
    }

    const seeded = createSampleAccounts();
    saveAccounts(seeded);
    return seeded;
  }

  function saveAccounts(list = accounts) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  function generateTxId() {
    return Math.random().toString(36).substring(2, 10).toUpperCase();
  }

  function generateNextAccountNumber() {
    let maxNumber = STARTING_ACCOUNT_NUMBER - 1;
    for (const acc of accounts) {
      const parsed = Number.parseInt(acc.accountNumber, 10);
      if (!Number.isNaN(parsed) && parsed > maxNumber) {
        maxNumber = parsed;
      }
    }
    return String(maxNumber + 1);
  }

  function getActiveAccount() {
    return (
      accounts.find((acc) => acc.accountNumber === currentAccountNumber) || null
    );
  }

  function recordTransaction(account, type, amount) {
    account.transactions.unshift({
      id: generateTxId(),
      timestamp: new Date().toISOString(),
      type,
      amount: roundMoney(amount),
      balanceAfter: roundMoney(account.balance),
    });
  }

  // ---------------------------------------------------------
  // UI Feedback & Navigation
  // ---------------------------------------------------------

  function showStatus(message, kind = "info") {
    statusBanner.textContent = message;
    statusBanner.className = `status-banner ${kind}`;
  }

  function clearStatus() {
    statusBanner.textContent = "";
    statusBanner.className = "status-banner hidden";
  }

  function switchAuthTab(tab) {
    const isLogin = tab === "login";
    loginTabBtn.classList.toggle("active", isLogin);
    loginTabBtn.setAttribute("aria-selected", String(isLogin));
    registerTabBtn.classList.toggle("active", !isLogin);
    registerTabBtn.setAttribute("aria-selected", String(!isLogin));

    loginForm.classList.toggle("hidden", !isLogin);
    registerForm.classList.toggle("hidden", isLogin);
    clearStatus();
  }

  function renderAccountsOverview() {
    accountsOverview.replaceChildren();

    for (const acc of accounts) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "account-item";

      const infoWrap = document.createElement("div");
      const nameEl = document.createElement("strong");
      nameEl.textContent = acc.holderName;
      const numEl = document.createElement("span");
      numEl.textContent = `Account #${acc.accountNumber}`;
      infoWrap.append(nameEl, numEl);

      const badge = document.createElement("span");
      badge.className = acc.isLocked
        ? "badge badge-danger"
        : "badge badge-success";
      badge.textContent = acc.isLocked ? "Locked" : "Active";

      button.append(infoWrap, badge);
      button.addEventListener("click", () => {
        switchAuthTab("login");
        loginAccountNumberInput.value = acc.accountNumber;
        loginPinInput.value = "";
        loginPinInput.focus();
        showStatus(
          `Selected Account #${acc.accountNumber}. Enter your 4-digit PIN to sign in.`,
          "info",
        );
      });

      accountsOverview.appendChild(button);
    }
  }

  function renderDashboard() {
    const account = getActiveAccount();
    if (!account) {
      authView.classList.remove("hidden");
      dashboardView.classList.add("hidden");
      logoutBtn.classList.add("hidden");
      renderAccountsOverview();
      return;
    }

    authView.classList.add("hidden");
    dashboardView.classList.remove("hidden");
    logoutBtn.classList.remove("hidden");

    dashHolderName.textContent = account.holderName;
    dashAccountNumber.textContent = account.accountNumber;
    dashBalance.textContent = isBalanceHidden
      ? "••••••"
      : formatCurrency(account.balance);
    toggleBalanceBtn.textContent = isBalanceHidden
      ? "Show Balance"
      : "Hide Balance";

    detailAccountNumber.textContent = account.accountNumber;
    detailHolderName.textContent = account.holderName;
    detailCreatedAt.textContent = formatDateTime(account.createdAt);

    renderTransactions(account);
  }

  function renderTransactions(account) {
    const selectedType = txFilter.value;
    const filtered =
      selectedType === "all"
        ? account.transactions
        : account.transactions.filter((tx) => tx.type === selectedType);

    txTableBody.replaceChildren();

    if (filtered.length === 0) {
      emptyTxMessage.classList.remove("hidden");
      return;
    }

    emptyTxMessage.classList.add("hidden");

    for (const tx of filtered) {
      const row = document.createElement("tr");

      const dateCell = document.createElement("td");
      dateCell.textContent = formatDateTime(tx.timestamp);

      const typeCell = document.createElement("td");
      const badge = document.createElement("span");
      if (tx.type === "Withdrawal") {
        badge.className = "badge badge-danger";
      } else if (tx.type === "Deposit") {
        badge.className = "badge badge-success";
      } else {
        badge.className = "badge badge-info";
      }
      badge.textContent = tx.type;
      typeCell.appendChild(badge);

      const amountCell = document.createElement("td");
      const isWithdrawal = tx.type === "Withdrawal";
      amountCell.className = `num ${isWithdrawal ? "tx-negative" : "tx-positive"}`;
      amountCell.textContent = `${isWithdrawal ? "-" : "+"}${formatCurrency(tx.amount)}`;

      const balanceCell = document.createElement("td");
      balanceCell.className = "num";
      balanceCell.textContent = formatCurrency(tx.balanceAfter);

      row.append(dateCell, typeCell, amountCell, balanceCell);
      txTableBody.appendChild(row);
    }
  }

  // ---------------------------------------------------------
  // Event Handlers: Authentication & Account Management
  // ---------------------------------------------------------

  loginTabBtn.addEventListener("click", () => switchAuthTab("login"));
  registerTabBtn.addEventListener("click", () => switchAuthTab("register"));

  toggleLoginPinBtn.addEventListener("click", () => {
    const showing = loginPinInput.type === "text";
    loginPinInput.type = showing ? "password" : "text";
    toggleLoginPinBtn.textContent = showing ? "Show" : "Hide";
  });

  loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const accountNumber = loginAccountNumberInput.value.trim();
    const pin = loginPinInput.value.trim();

    if (!accountNumber) {
      showStatus("Please enter an account number.", "error");
      return;
    }

    if (!isValidPin(pin)) {
      showStatus("PIN must be exactly 4 digits (0-9).", "error");
      return;
    }

    const account = accounts.find((acc) => acc.accountNumber === accountNumber);
    if (!account) {
      showStatus(
        "Account not found. Please check your account number.",
        "error",
      );
      return;
    }

    if (account.isLocked) {
      showStatus(
        "This account is locked due to multiple incorrect PIN attempts.",
        "error",
      );
      return;
    }

    if (account.pin !== pin) {
      account.failedPinAttempts += 1;
      const remaining = MAX_FAILED_PIN_ATTEMPTS - account.failedPinAttempts;

      if (remaining <= 0) {
        account.isLocked = true;
        saveAccounts();
        renderAccountsOverview();
        showStatus(
          "Incorrect PIN. Maximum attempts reached — this account is now locked.",
          "error",
        );
        return;
      }

      saveAccounts();
      showStatus(`Incorrect PIN. ${remaining} attempt(s) remaining.`, "error");
      return;
    }

    account.failedPinAttempts = 0;
    saveAccounts();

    currentAccountNumber = account.accountNumber;
    isBalanceHidden = false;
    loginForm.reset();
    showStatus(`Welcome back, ${account.holderName}!`, "success");
    renderDashboard();
  });

  registerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const holderName = registerNameInput.value.trim();
    const pin = registerPinInput.value.trim();
    const rawDeposit = Number.parseFloat(registerDepositInput.value);

    if (!holderName) {
      showStatus("Account holder name cannot be empty.", "error");
      return;
    }

    if (!isValidPin(pin)) {
      showStatus("PIN must be exactly 4 digits (0-9).", "error");
      return;
    }

    if (Number.isNaN(rawDeposit) || rawDeposit < 0) {
      showStatus("Initial deposit must be $0.00 or more.", "error");
      return;
    }

    const initialDeposit = roundMoney(rawDeposit);
    const newAccountNumber = generateNextAccountNumber();
    const now = new Date().toISOString();

    const newAccount = {
      accountNumber: newAccountNumber,
      holderName,
      pin,
      balance: initialDeposit,
      isLocked: false,
      failedPinAttempts: 0,
      createdAt: now,
      transactions: [],
    };

    if (initialDeposit > 0) {
      recordTransaction(newAccount, "Initial Deposit", initialDeposit);
    }

    accounts.push(newAccount);
    saveAccounts();

    registerForm.reset();
    registerDepositInput.value = "100.00";
    switchAuthTab("login");
    loginAccountNumberInput.value = newAccountNumber;
    renderAccountsOverview();
    showStatus(
      `Account created! Your new account number is ${newAccountNumber}. You can now log in.`,
      "success",
    );
  });

  logoutBtn.addEventListener("click", () => {
    currentAccountNumber = null;
    txFilter.value = "all";
    showStatus("You have been logged out safely.", "info");
    renderDashboard();
  });

  resetDemoBtn.addEventListener("click", () => {
    accounts = createSampleAccounts();
    saveAccounts();
    currentAccountNumber = null;
    switchAuthTab("login");
    loginForm.reset();
    showStatus(
      "Demo accounts have been reset to their default balances and PINs.",
      "info",
    );
    renderDashboard();
  });

  // ---------------------------------------------------------
  // Event Handlers: Banking Operations
  // ---------------------------------------------------------

  toggleBalanceBtn.addEventListener("click", () => {
    isBalanceHidden = !isBalanceHidden;
    renderDashboard();
  });

  document.querySelectorAll(".quick-amounts").forEach((group) => {
    group.addEventListener("click", (event) => {
      const chip = event.target.closest(".chip");
      if (!chip) return;

      const targetId = group.getAttribute("data-target");
      const input = document.getElementById(targetId);
      if (input) {
        input.value = chip.getAttribute("data-amount");
        input.focus();
      }
    });
  });

  depositForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const account = getActiveAccount();
    if (!account) return;

    const rawAmount = Number.parseFloat(depositAmountInput.value);
    if (Number.isNaN(rawAmount) || rawAmount <= 0) {
      showStatus("Deposit amount must be greater than $0.00.", "error");
      return;
    }

    const amount = roundMoney(rawAmount);
    account.balance = roundMoney(account.balance + amount);
    recordTransaction(account, "Deposit", amount);
    saveAccounts();

    depositForm.reset();
    showStatus(
      `Deposited ${formatCurrency(amount)}. New balance: ${formatCurrency(account.balance)}.`,
      "success",
    );
    renderDashboard();
  });

  withdrawForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const account = getActiveAccount();
    if (!account) return;

    const rawAmount = Number.parseFloat(withdrawAmountInput.value);
    if (Number.isNaN(rawAmount) || rawAmount <= 0) {
      showStatus("Withdrawal amount must be greater than $0.00.", "error");
      return;
    }

    const amount = roundMoney(rawAmount);
    if (amount > account.balance) {
      showStatus(
        `Insufficient funds. Your available balance is ${formatCurrency(account.balance)}.`,
        "error",
      );
      return;
    }

    account.balance = roundMoney(account.balance - amount);
    recordTransaction(account, "Withdrawal", amount);
    saveAccounts();

    withdrawForm.reset();
    showStatus(
      `Withdrew ${formatCurrency(amount)}. Remaining balance: ${formatCurrency(account.balance)}.`,
      "success",
    );
    renderDashboard();
  });

  txFilter.addEventListener("change", () => {
    const account = getActiveAccount();
    if (account) {
      renderTransactions(account);
    }
  });

  changePinForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const account = getActiveAccount();
    if (!account) return;

    const currentPin = currentPinInput.value.trim();
    const newPin = newPinInput.value.trim();

    if (account.pin !== currentPin) {
      showStatus("Current PIN is incorrect.", "error");
      return;
    }

    if (!isValidPin(newPin)) {
      showStatus("New PIN must be exactly 4 digits (0-9).", "error");
      return;
    }

    if (newPin === currentPin) {
      showStatus("New PIN must be different from your current PIN.", "error");
      return;
    }

    account.pin = newPin;
    saveAccounts();
    changePinForm.reset();
    showStatus("Your PIN has been updated successfully.", "success");
  });

  // Initial render
  renderDashboard();
})();
