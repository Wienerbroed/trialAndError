<script>
    import { onMount } from 'svelte';

    let loggedIn = false;
    let balance = 0;

    async function fetchBalance() {
        const token = localStorage.getItem("token");
        if (!token) return;

        try {
            const res = await fetch("http://localhost:3000/protected", {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!res.ok) throw new Error("Failed to fetch user");
            const data = await res.json();
            balance = data.user.swoosh || 0;
        } catch (err) {
            console.error("Error fetching balance:", err);
        }
    }

    function logout() {
        localStorage.removeItem("token");
        loggedIn = false;
        balance = 0;
        window.location.hash = "/";
    }

    function goToTransactions() {
        window.location.hash = "/transactions";
    }

    function updateLoginStatus() {
        loggedIn = !!localStorage.getItem("token");
        if (loggedIn) fetchBalance();
    }

    onMount(() => {
        updateLoginStatus();
        window.addEventListener("login", updateLoginStatus);
        window.addEventListener("hashchange", updateLoginStatus);
    });
</script>

<nav class="navbar">
    {#if loggedIn}
        <div class="left-links">
            <a href="#/UserPage">Home</a>
            <a href="#/Sales">Marketplace</a>
        </div>
        <div class="right-links">
            <span class="balance" on:click={goToTransactions}>💰 {balance}</span>
            <button on:click={logout}>Logout</button>
        </div>
    {:else}
        <div class="left-links">
            <a href="#/">Home</a>
            <a href="#/about">About</a>
        </div>
    {/if}
</nav>

<style>
.navbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #333;
    color: white;
    padding: 10px 20px;
}

.navbar a, .navbar button {
    color: white;
    text-decoration: none;
    background: none;
    border: none;
    cursor: pointer;
    font-size: 16px;
    margin-right: 15px;
}

.navbar button:hover, .navbar a:hover {
    text-decoration: underline;
}

.left-links, .right-links {
    display: flex;
    align-items: center;
}

.right-links {
    gap: 15px;
}

.balance {
    font-weight: bold;
    cursor: pointer;
    text-decoration: underline;
}
</style>
