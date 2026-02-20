<script>
import { onMount } from 'svelte';

let token = '';
let newPassword = '';
let message = '';
let error = '';

onMount(() => {
    const hash = window.location.hash; // #/reset-password?token=...
    const queryString = hash.split('?')[1]; // token=...

    if (!queryString) {
        error = "Invalid reset link";
        return;
    }

    const params = new URLSearchParams(queryString);
    token = params.get('token');

    if (!token) {
        error = "Missing reset token";
    }
});

async function handleReset() {
    error = '';
    message = '';

    if (!newPassword) {
        error = "Please enter a new password";
        return;
    }

    try {
        const res = await fetch('http://localhost:3000/reset-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, newPassword })
        });

        const data = await res.json();

        if (!res.ok) {
            error = data.error;
            return;
        }

        message = "Password successfully updated!";
        newPassword = '';

        setTimeout(() => {
            window.location.hash = '/'; // go back to home/login page
        }, 3000);

    } catch (err) {
        error = "Server error";
        console.error(err);
    }
}
</script>


<h2>Reset Password</h2>

{#if error}<p style="color:red">{error}</p>{/if}
{#if message}<p style="color:green">{message}</p>{/if}

{#if !message}
    <input type="password" placeholder="New password" bind:value={newPassword} />
    <button on:click={handleReset}>Reset Password</button>
{/if}
