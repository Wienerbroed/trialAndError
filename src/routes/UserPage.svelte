<script>
import { onMount } from "svelte";

let user = null;
let posts = [];
let title = "", description = "", price = 1, amount = 1, category = "misc", imageFile = null;
let editPostId = null;
let API = "http://localhost:3000";

// Fetch user info
async function fetchProtectedData() {
    const token = localStorage.getItem("token");
    if (!token) { window.location.pathname = "/"; return; }
    const res = await fetch(`${API}/protected`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status !== 200) { localStorage.removeItem("token"); window.location.pathname = "/"; return; }
    const data = await res.json();
    user = data.user;
}

// Load only user's posts
async function loadPosts() {
    const token = localStorage.getItem("token");
    if (!token) return;

    const res = await fetch(`${API}/sales/user`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) {
        posts = await res.json();
    } else {
        const data = await res.json();
        alert(data.error);
    }
}

// Create or update post
async function createPost() {
    const token = localStorage.getItem("token");
    if (!token) return;

    const formData = new FormData();
    formData.append("title", title);
    formData.append("description", description);
    formData.append("price", price);
    formData.append("amount", amount);
    formData.append("category", category);
    if (imageFile) formData.append("image", imageFile);

    let url = editPostId ? `${API}/sales/${editPostId}` : `${API}/sales`;
    let method = editPostId ? "PUT" : "POST";

    const res = await fetch(url, { method, headers: { Authorization: `Bearer ${token}` }, body: formData });
    if (res.ok) {
        title = description = ""; price = 1; amount = 1; category = "misc"; imageFile = null; editPostId = null;
        await loadPosts(); await fetchProtectedData();
    } else { const data = await res.json(); alert(data.error); }
}

// Edit post
function editPost(post) {
    editPostId = post._id;
    title = post.title; description = post.description; price = post.price;
    amount = post.amount; category = post.category;
}

// Delete post
async function deletePost(postId) {
    const token = localStorage.getItem("token");
    if (!token) return;

    const res = await fetch(`${API}/sales/${postId}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) await loadPosts();
    else { const data = await res.json(); alert(data.error); }
}

onMount(() => { fetchProtectedData(); loadPosts(); });
</script>

<h1>User Dashboard</h1>

{#if user}
<div class="card form-card">
    <h2>Welcome, {user.username}</h2>
    <p><strong>Swoosh:</strong> {user.swoosh}</p>
</div>
{/if}

<hr>
<h2>{editPostId ? "Edit Sales Post" : "Create Sales Post"}</h2>
<div class="card form-card">
    <input placeholder="Title" bind:value={title}/>
    <textarea placeholder="Description" bind:value={description}></textarea>
    <input type="number" min="1" placeholder="Price" bind:value={price}/>
    <input type="number" min="1" placeholder="Amount" bind:value={amount}/>
    <select bind:value={category}>
        <option value="toys">Toys</option>
        <option value="electronics">Electronics</option>
        <option value="food">Food</option>
        <option value="furniture">Furniture</option>
        <option value="misc">Misc</option>
    </select>
    <input type="file" accept="image/*" on:change={(e)=>imageFile=e.target.files[0]}/>
    <button on:click={createPost}>{editPostId?"Update Post":"Post Item"}</button>
</div>

<hr>
<h2>My Posts</h2>
{#if posts.length === 0}<p>No posts yet.</p>
{:else}
{#each posts as post}
<div class="card form-card">
    {#if post.imageUrl}
    <img src={`http://localhost:3000${post.imageUrl}`} alt={post.title}/>
    {/if}
    <h3>{post.title}</h3>
    <p>{post.description}</p>
    <p><strong>Price:</strong> {post.price} swoosh</p>
    <p><strong>Amount:</strong> {post.amount}</p>
    <p><strong>Category:</strong> {post.category}</p>

    <button on:click={()=>editPost(post)}>Edit</button>
    <button on:click={()=>deletePost(post._id)}>Delete</button>
</div>
{/each}
{/if}

<style>
h1, h2, h3 {
    text-align: center;
}

.card { 
    background:#635b5b; 
    padding:15px; 
    margin-bottom:15px; 
    border-radius:8px; 
}
.form-card {
    max-width: 50%; 
    margin: 0 auto 15px auto;
}
input,textarea,select{ 
    display:block; 
    margin-bottom:10px; 
    width:100%; 
    padding:8px; 
    box-sizing: border-box;
}
button{ 
    padding:8px 12px; 
    cursor:pointer; 
    margin-right:5px;
}
img{
    margin-top:10px; 
    border-radius:4px; 
    max-width:100%; 
    height:auto;
}
hr{ margin:30px 0; }
</style>
