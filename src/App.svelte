<script>
    import { onMount } from 'svelte';
    import Home from './routes/Home.svelte';
    import UserPage from './routes/UserPage.svelte';
    import Sales from './routes/Sales.svelte';
    import Transactions from './routes/Transactions.svelte';
    import Navbar from './routes/layout/Navbar.svelte';
    import ResetPassword from './routes/ResetPassword.svelte';

    let currentPage = '';
    let isLoggedIn = false;

    // ------------------ Routing ------------------
    function syncRoute() {
        const hash = window.location.hash.replace('#', '').toLowerCase();
        currentPage = hash.split('?')[0] || '/';
    }

    function navigate(path) {
        window.location.hash = path;
    }

    // ------------------ Login Handler ------------------
    function handleLoginSuccess() {
        isLoggedIn = true;
        window.dispatchEvent(new Event("login")); // update Navbar
        navigate('/userpage');
    }

    onMount(() => {
        syncRoute();

        // Check for persisted token
        const token = localStorage.getItem('token');
        if (token) isLoggedIn = true;

        window.addEventListener('hashchange', syncRoute);
    });
</script>

<Navbar />

<main class="content">
    {#if currentPage === '/' || currentPage === '/login' || currentPage === '/register'}
        <Home on:loginSuccess={handleLoginSuccess} />

    {:else if currentPage === '/userpage'}
        {#if isLoggedIn}
            <UserPage />
        {:else}
            <Home on:loginSuccess={handleLoginSuccess} />
        {/if}

    {:else if currentPage === '/sales'}
        {#if isLoggedIn}
            <Sales />
        {:else}
            <Home on:loginSuccess={handleLoginSuccess} />
        {/if}

    {:else if currentPage === '/transactions'}
        {#if isLoggedIn}
            <Transactions />
        {:else}
            <Home on:loginSuccess={handleLoginSuccess} />
        {/if}

    {:else if currentPage === '/reset-password'}
        <ResetPassword />

    {:else}
        <p>Page not found</p>
    {/if}
</main>

<style>
.content {
    margin-top: 20px;
    margin-bottom: 50px;
    padding: 20px;
}
</style>
