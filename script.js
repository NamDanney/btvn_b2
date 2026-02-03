// ============================================
// CONFIGURATION
// ============================================
const API_URL = 'http://localhost:3000';
const POSTS_ENDPOINT = `${API_URL}/posts`;

// ============================================
// STATE MANAGEMENT
// ============================================
let posts = [];
let currentFilter = 'all'; // 'all', 'active', 'deleted'

// ============================================
// DOM ELEMENTS
// ============================================
const addPostForm = document.getElementById('addPostForm');
const postTitleInput = document.getElementById('postTitle');
const postViewsInput = document.getElementById('postViews');
const postsContainer = document.getElementById('postsContainer');
const loadingIndicator = document.getElementById('loadingIndicator');
const emptyState = document.getElementById('emptyState');
const toastContainer = document.getElementById('toastContainer');

// Filter buttons
const showAllBtn = document.getElementById('showAll');
const showActiveBtn = document.getElementById('showActive');
const showDeletedBtn = document.getElementById('showDeleted');

// ============================================
// INITIALIZATION
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

function initializeApp() {
    // Load posts
    loadPosts();

    // Setup event listeners
    setupEventListeners();
}

function setupEventListeners() {
    // Form submission
    addPostForm.addEventListener('submit', handleAddPost);

    // Filter buttons
    showAllBtn.addEventListener('click', () => setFilter('all'));
    showActiveBtn.addEventListener('click', () => setFilter('active'));
    showDeletedBtn.addEventListener('click', () => setFilter('deleted'));
}

// ============================================
// API FUNCTIONS
// ============================================

/**
 * Tải tất cả posts từ API
 */
async function loadPosts() {
    try {
        showLoading(true);
        const response = await fetch(POSTS_ENDPOINT);

        if (!response.ok) {
            throw new Error('Không thể tải posts');
        }

        posts = await response.json();

        // Đảm bảo mỗi post có thuộc tính isDeleted
        posts = posts.map(post => ({
            ...post,
            isDeleted: post.isDeleted || false
        }));

        renderPosts();
    } catch (error) {
        console.error('Error loading posts:', error);
        showToast('Không thể tải posts. Vui lòng kiểm tra JSON Server!', 'error');
    } finally {
        showLoading(false);
    }
}

/**
 * Tính ID tự tăng dựa trên maxId + 1
 */
function getNextId() {
    if (posts.length === 0) {
        return 1;
    }

    // Lấy ID lớn nhất hiện tại
    const maxId = Math.max(...posts.map(post => parseInt(post.id) || 0));
    return maxId + 1;
}

/**
 * Thêm post mới với ID tự tăng
 */
async function addPost(title, views) {
    try {
        const nextId = getNextId();

        const newPost = {
            id: nextId.toString(),
            title: title,
            views: parseInt(views),
            isDeleted: false
        };

        const response = await fetch(POSTS_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(newPost)
        });

        if (!response.ok) {
            throw new Error('Không thể thêm post');
        }

        const createdPost = await response.json();
        posts.push(createdPost);

        showToast(`✨ Post "${title}" đã được tạo với ID: ${nextId}`, 'success');
        renderPosts();

        return createdPost;
    } catch (error) {
        console.error('Error adding post:', error);
        showToast('Không thể thêm post', 'error');
        throw error;
    }
}

/**
 * Xóa mềm post - Thêm isDeleted: true
 */
async function softDeletePost(id) {
    try {
        const post = posts.find(p => p.id === id);

        if (!post) {
            throw new Error('Post không tồn tại');
        }

        const updatedPost = {
            ...post,
            isDeleted: true
        };

        const response = await fetch(`${POSTS_ENDPOINT}/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(updatedPost)
        });

        if (!response.ok) {
            throw new Error('Không thể xóa post');
        }

        // Update local state
        const index = posts.findIndex(p => p.id === id);
        if (index !== -1) {
            posts[index] = await response.json();
        }

        showToast(`🗑️ Post "${post.title}" đã được xóa (soft delete)`, 'success');
        renderPosts();
    } catch (error) {
        console.error('Error soft deleting post:', error);
        showToast('Không thể xóa post', 'error');
    }
}

/**
 * Khôi phục post đã xóa mềm
 */
async function restorePost(id) {
    try {
        const post = posts.find(p => p.id === id);

        if (!post) {
            throw new Error('Post không tồn tại');
        }

        const updatedPost = {
            ...post,
            isDeleted: false
        };

        const response = await fetch(`${POSTS_ENDPOINT}/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(updatedPost)
        });

        if (!response.ok) {
            throw new Error('Không thể khôi phục post');
        }

        // Update local state
        const index = posts.findIndex(p => p.id === id);
        if (index !== -1) {
            posts[index] = await response.json();
        }

        showToast(`♻️ Post "${post.title}" đã được khôi phục`, 'success');
        renderPosts();
    } catch (error) {
        console.error('Error restoring post:', error);
        showToast('Không thể khôi phục post', 'error');
    }
}

/**
 * Xóa cứng post (xóa vĩnh viễn)
 */
async function hardDeletePost(id) {
    try {
        const post = posts.find(p => p.id === id);

        if (!post) {
            throw new Error('Post không tồn tại');
        }

        if (!confirm(`Bạn có chắc muốn XÓA VĨNH VIỄN post "${post.title}"?`)) {
            return;
        }

        const response = await fetch(`${POSTS_ENDPOINT}/${id}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            throw new Error('Không thể xóa post');
        }

        // Update local state
        posts = posts.filter(p => p.id !== id);

        showToast(`🔥 Post "${post.title}" đã bị xóa vĩnh viễn`, 'success');
        renderPosts();
    } catch (error) {
        console.error('Error hard deleting post:', error);
        showToast('Không thể xóa post', 'error');
    }
}

// ============================================
// EVENT HANDLERS
// ============================================

async function handleAddPost(e) {
    e.preventDefault();

    const title = postTitleInput.value.trim();
    const views = postViewsInput.value.trim();

    if (!title || !views) {
        showToast('Vui lòng nhập đầy đủ thông tin', 'error');
        return;
    }

    try {
        await addPost(title, views);

        // Reset form
        addPostForm.reset();
        postViewsInput.value = '0';
    } catch (error) {
        // Error already handled in addPost
    }
}

// ============================================
// RENDERING FUNCTIONS
// ============================================

function renderPosts() {
    // Filter posts based on current filter
    const filteredPosts = getFilteredPosts();

    if (filteredPosts.length === 0) {
        postsContainer.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }

    postsContainer.style.display = 'grid';
    emptyState.style.display = 'none';

    postsContainer.innerHTML = filteredPosts
        .map(post => createPostCard(post))
        .join('');

    // Attach event listeners to buttons
    attachPostEventListeners();
}

function createPostCard(post) {
    const isDeleted = post.isDeleted === true;

    return `
        <div class="post-card ${isDeleted ? 'deleted' : ''}" data-post-id="${post.id}">
            <div class="post-header">
                <div class="post-info">
                    <h3 class="post-title">${escapeHtml(post.title)}</h3>
                    <div class="post-meta">
                        <span class="post-meta-item">
                            📊 <strong>${post.views}</strong> lượt xem
                        </span>
                        <span class="post-meta-item">
                            🆔 ID: <strong>${post.id}</strong>
                        </span>
                    </div>
                </div>
                ${isDeleted
            ? '<span class="post-badge deleted-badge">Đã xóa</span>'
            : '<span class="post-badge">Hoạt động</span>'
        }
            </div>
            
            <div class="post-actions">
                ${isDeleted
            ? `
                        <button class="btn btn-success btn-sm restore-btn" data-id="${post.id}">
                            <span class="btn-icon">♻️</span>
                            Khôi phục
                        </button>
                        <button class="btn btn-danger btn-sm hard-delete-btn" data-id="${post.id}">
                            <span class="btn-icon">🔥</span>
                            Xóa vĩnh viễn
                        </button>
                    `
            : `
                        <button class="btn btn-danger btn-sm soft-delete-btn" data-id="${post.id}">
                            <span class="btn-icon">🗑️</span>
                            Xóa mềm
                        </button>
                    `
        }
            </div>
        </div>
    `;
}

function attachPostEventListeners() {
    // Soft delete buttons
    document.querySelectorAll('.soft-delete-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.dataset.id;
            softDeletePost(id);
        });
    });

    // Restore buttons
    document.querySelectorAll('.restore-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.dataset.id;
            restorePost(id);
        });
    });

    // Hard delete buttons
    document.querySelectorAll('.hard-delete-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.dataset.id;
            hardDeletePost(id);
        });
    });
}

// ============================================
// FILTER FUNCTIONS
// ============================================

function setFilter(filter) {
    currentFilter = filter;

    // Update active button
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    if (filter === 'all') {
        showAllBtn.classList.add('active');
    } else if (filter === 'active') {
        showActiveBtn.classList.add('active');
    } else if (filter === 'deleted') {
        showDeletedBtn.classList.add('active');
    }

    renderPosts();
}

function getFilteredPosts() {
    if (currentFilter === 'all') {
        return posts;
    } else if (currentFilter === 'active') {
        return posts.filter(post => !post.isDeleted);
    } else if (currentFilter === 'deleted') {
        return posts.filter(post => post.isDeleted);
    }
    return posts;
}

// ============================================
// UI UTILITY FUNCTIONS
// ============================================

function showLoading(show) {
    if (show) {
        loadingIndicator.style.display = 'flex';
        postsContainer.style.display = 'none';
        emptyState.style.display = 'none';
    } else {
        loadingIndicator.style.display = 'none';
    }
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icon = type === 'success' ? '✅' : '❌';

    toast.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <span class="toast-message">${escapeHtml(message)}</span>
    `;

    toastContainer.appendChild(toast);

    // Auto remove after 3 seconds
    setTimeout(() => {
        toast.style.animation = 'slideIn var(--transition-base) reverse';
        setTimeout(() => {
            toast.remove();
        }, 250);
    }, 3000);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
