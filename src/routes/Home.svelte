<script>
    import { createEventDispatcher } from 'svelte';
    const dispatch = createEventDispatcher();

    let username = '';
    let email = '';
    let password = '';
    let message = '';
    let mode = 'login';

    async function handleSubmit() {
        message = '';

        let endpoint = '';
        let body = {};

        if (mode === 'login') {
            endpoint = '/login';
            body = { username, password };
        }

        if (mode === 'register') {
            endpoint = '/register';
            body = { username, email, password };
        }

        if (mode === 'forgot') {
            endpoint = '/forgot-password';
            body = { email };
        }

        try {
            const res = await fetch(`http://localhost:3000${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            const data = await res.json();

            if (!res.ok) {
                message = data.error || 'Something went wrong';
                return;
            }

            if (mode === 'login') {
                localStorage.setItem('token', data.token);
                dispatch('loginSuccess');                   
                window.dispatchEvent(new Event("login"));  
            } else {
                message = data.message;
                mode = 'login';
            }

        } catch (err) {
            message = 'Server error';
            console.error(err);
        }
    }

    function switchMode(newMode) {
        mode = newMode;
        message = '';
        username = '';
        password = '';
        email = '';
    }
</script>

<div class="form-container">
    <form on:submit|preventDefault={handleSubmit}>
        <h2>
            {mode === 'login' && 'Login'}
            {mode === 'register' && 'Register'}
            {mode === 'forgot' && 'Forgot Password'}
        </h2>

        {#if mode !== 'forgot'}
            <input type="text" placeholder="Username" bind:value={username} required />
        {/if}

        {#if mode === 'register' || mode === 'forgot'}
            <input type="email" placeholder="Email" bind:value={email} required />
        {/if}

        {#if mode !== 'forgot'}
            <input type="password" placeholder="Password" bind:value={password} required />
        {/if}

        <button type="submit">
            {#if mode === 'login'}Login{/if}
            {#if mode === 'register'}Register{/if}
            {#if mode === 'forgot'}Send Reset Link{/if}
        </button>

    </form>

    <div class="switch-buttons">
        {#if mode !== 'login'}
            <button on:click={() => switchMode('login')}>Login</button>
        {/if}
        {#if mode !== 'register'}
            <button on:click={() => switchMode('register')}>Register</button>
        {/if}
        {#if mode !== 'forgot'}
            <button on:click={() => switchMode('forgot')}>Forgot Password?</button>
        {/if}
    </div>

    {#if message}
        <p class="message">{message}</p>
    {/if}
</div>

<style>
.form-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 80vh;
}

form {
    display: flex;
    flex-direction: column;
    width: 300px;
    gap: 10px;
}

input, button {
    padding: 8px;
    font-size: 16px;
}

button {
    cursor: pointer;
}

.switch-buttons {
    margin-top: 10px;
    display: flex;
    flex-direction: column;
    gap: 5px;
    width: 300px; /* match form width */
}

.switch-buttons button {
    width: 100%;
}

.message {
    margin-top: 10px;
    color: #444;
    text-align: center;
}
</style>
