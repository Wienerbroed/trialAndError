<script>
import { onMount } from "svelte";

let posts = [];
let API = "http://localhost:3000";

async function loadPosts() {
    const res = await fetch(`${API}/sales`);
    posts = await res.json();

    // initialize local stars selection for UI
    posts.forEach(p => p.userStars = 0);
}

// Buy
async function buy(postId) {
    const token = localStorage.getItem("token");
    const res = await fetch(`${API}/buy/${postId}`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) await loadPosts();
    else { const data = await res.json(); alert(data.error); }
}

// Submit rating
async function submitReview(post) {
    const token = localStorage.getItem("token");
    if (!token) return;

    const res = await fetch(`${API}/review/${post._id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ stars: post.userStars })
    });

    if (res.ok) await loadPosts();
    else { const data = await res.json(); alert(data.error); }
}

// Set rating stars
function setStars(post, num) {
    post.userStars = num;
    posts = [...posts]; // trigger reactivity so stars color updates
}

onMount(loadPosts);
</script>

<h1 style="text-align:center;">Marketplace</h1>

<div class="sales-container">
{#if posts.length === 0}
    <p>No active sales.</p>
{:else}
    {#each posts as post}
    <div class="card">
        {#if post.imageUrl}
        <img src={`http://localhost:3000${post.imageUrl}`} alt={post.title}/>
        {/if}
        <h3>{post.title}</h3>
        <p>{post.description}</p>
        <p><strong>Price:</strong> {post.price} swoosh</p>
        <p><strong>Amount:</strong> {post.amount}</p>
        <p><strong>Category:</strong> {post.category}</p>
        <p><strong>Overall Rating:</strong> {post.stars || 0} ⭐</p>

        <button class="buy-btn" on:click={()=>buy(post._id)}>Buy</button>

        <div class="rating-container">
            {#each [1,2,3,4,5] as n}
                <span 
                    class={n <= post.userStars ? 'filled-star' : 'empty-star'} 
                    on:click={()=>setStars(post, n)}>
                    ★
                </span>
            {/each}
            <button class="submit-btn" on:click={()=>submitReview(post)}>Submit Rating</button>
        </div>
    </div>
    {/each}
{/if}
</div>

<style>
.sales-container {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 20px;
}

.card {
    width: 45%; /* half page width minus gap */
    max-width: 500px;
    background: #555050;
    padding: 15px;
    margin-bottom: 15px;
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    box-sizing: border-box;
}

.card img {
    width: 100%;
    height: 200px;
    object-fit: cover;
    border-radius: 6px;
    margin-bottom: 10px;
}

.buy-btn, .submit-btn {
    padding: 8px 12px;
    cursor: pointer;
    margin-top: 10px;
    border: none;
    border-radius: 4px;
    background-color: #007bff;
    color: white;
    font-weight: bold;
}

.buy-btn:hover, .submit-btn:hover { background-color: #0056b3; }

.rating-container {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-top: 10px;
}

.rating-container span {
    font-size: 25px;
    cursor: pointer;
    transition: color 0.2s;
}

.filled-star { color: gold; }
.empty-star { color: lightgray; }

h1 { margin-bottom: 20px; }
</style>
