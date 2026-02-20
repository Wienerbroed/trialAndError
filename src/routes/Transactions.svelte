<script>
    import { onMount } from 'svelte';
    import { writable } from 'svelte/store';

    const transactions = writable([]);
    const fromDate = writable('');
    const toDate = writable('');
    const loading = writable(false);
    const error = writable('');

    let userSwoosh = 0; // To track running balance

    // Fetch logged-in user's current swoosh
    const fetchUser = async () => {
        const token = localStorage.getItem('token');
        if (!token) return;

        try {
            const res = await fetch('http://localhost:3000/protected', {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            if (data.user) userSwoosh = data.user.swoosh;
        } catch (err) {
            console.error(err);
        }
    };

    // Fetch transactions
    const fetchTransactions = async () => {
        loading.set(true);
        error.set('');
        const token = localStorage.getItem('token');
        if (!token) return;

        const params = new URLSearchParams();
        if ($fromDate) params.append('fromDate', $fromDate);
        if ($toDate) params.append('toDate', $toDate);

        try {
            const res = await fetch(`http://localhost:3000/transactions?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!res.ok) throw new Error('Failed to fetch transactions');
            const data = await res.json();

            // Calculate running balance for each transaction
            let runningBalance = userSwoosh;
            const mapped = data.map(t => {
                // Determine change based on user role
                const amountChange = t.buyerId === t.loggedInUserId ? -t.price : t.price;
                if (t.buyerId === t.loggedInUserId) runningBalance -= t.price;
                else if (t.sellerId === t.loggedInUserId) runningBalance += t.price;

                return { ...t, accountBalance: runningBalance };
            });

            transactions.set(mapped);
        } catch (err) {
            console.error(err);
            error.set(err.message);
        } finally {
            loading.set(false);
        }
    };

    const filterTransactions = () => {
        fetchTransactions();
    };

    onMount(async () => {
        await fetchUser();
        fetchTransactions();
    });
</script>

<style>
    .transactions {
        max-width: 900px;
        margin: auto;
        padding: 20px;
    }
    table {
        width: 100%;
        border-collapse: collapse;
    }
    th, td {
        padding: 10px;
        border: 1px solid #ccc;
        text-align: left;
        background-color: white; /* Set cell background to white */
        color: black;            /* Set text color to black */
    }
    th {
        background-color: #f0f0f0; /* Optional header background */
    }
    input {
        padding: 5px;
        margin-right: 10px;
    }
    button {
        padding: 5px 10px;
        cursor: pointer;
    }
    .error {
        color: red;
        margin-bottom: 10px;
    }
</style>

<div class="transactions">
    <h2>Transactions</h2>

    {#if $error}
        <div class="error">{$error}</div>
    {/if}

    <div>
        <label>From: <input type="date" bind:value={$fromDate} /></label>
        <label>To: <input type="date" bind:value={$toDate} /></label>
        <button on:click={filterTransactions}>Filter</button>
    </div>

    {#if $loading}
        <p>Loading...</p>
    {:else if $transactions.length === 0}
        <p>No transactions found.</p>
    {:else}
        <table>
            <thead>
                <tr>
                    <th>Date</th>
                    <th>Buyer</th>
                    <th>Seller</th>
                    <th>Amount</th>
                    <th>Account Balance</th>
                </tr>
            </thead>
            <tbody>
                {#each $transactions as t}
                    <tr>
                        <td>{new Date(t.createdAt).toLocaleString()}</td>
                        <td>{t.buyerUsername}</td>
                        <td>{t.sellerUsername}</td>
                        <td>{t.price}</td>
                        <td>{t.accountBalance}</td>
                    </tr>
                {/each}
            </tbody>
        </table>
    {/if}
</div>
