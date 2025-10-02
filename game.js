const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- Game Setup ---
canvas.width = 800;
canvas.height = 600;

// --- Visual Enhancements ---
let grassPattern = null;
const skyGradient = ctx.createLinearGradient(0, 0, 0, 200);
skyGradient.addColorStop(0, '#87ceeb');
skyGradient.addColorStop(1, '#add8e6');

// --- Physics Constants ---
const friction = 0.035;
const minSpeed = 0.05;
const wall_bounce = -0.8;

// --- Game State ---
let turn = 'player';
let moving_owner = null;
let player_score = 0;
let ai_score = 0;
let effects = []; // For hit effects and other particles

// --- Game Objects ---
const horizonY = 200;

const player_ball = {
    x: 150, y: 400, vx: 0, vy: 0, radius: 8, color: 'white', inHole: false, isSinking: false
};

const ai_ball = {
    x: 150, y: 450, vx: 0, vy: 0, radius: 8, color: 'orange', inHole: false, isSinking: false
};

const hole = {
    x: 700, y: 400, radius: 12
};

const clouds = [
    { x: 150, y: 80, parts: [{dx:0, dy:0, r:30}, {dx:50, dy:0, r:40}, {dx:100, dy:0, r:30}], vx: 0.2 },
    { x: 550, y: 120, parts: [{dx:0, dy:0, r:40}, {dx:50, dy:0, r:50}, {dx:100, dy:0, r:40}], vx: 0.15 }
];

const trees = [
    { x: 100, scale: 0.8 }, { x: 250, scale: 1.0 }, { x: 400, scale: 0.9 }, { x: 600, scale: 0.7 }, { x: 750, scale: 1.1 }
];

const flowers = [];
for(let i=0; i<50; i++) {
    flowers.push({ x: Math.random() * canvas.width, color: ['red', 'white', 'purple', 'yellow'][Math.floor(Math.random()*4)] });
}

// --- Initialization ---
function createGrassPattern() {
    const patternCanvas = document.createElement('canvas');
    const pctx = patternCanvas.getContext('2d');
    patternCanvas.width = 50;
    patternCanvas.height = 50;
    pctx.fillStyle = '#228B22';
    pctx.fillRect(0, 0, 50, 50);
    for (let i = 0; i < 100; i++) {
        pctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.1})`;
        pctx.beginPath();
        pctx.arc(Math.random() * 50, Math.random() * 50, Math.random() * 1.5, 0, Math.PI * 2);
        pctx.fill();
    }
    return ctx.createPattern(patternCanvas, 'repeat');
}
grassPattern = createGrassPattern();

// --- Input Handling ---
canvas.addEventListener('mouseup', (e) => {
    if (isAiming) {
        isAiming = false;
        createHitEffect(player_ball.x, player_ball.y, 'white');
        const dx = aimStart.x - aimEnd.x;
        const dy = aimStart.y - aimEnd.y;
        player_ball.vx = dx / 10;
        player_ball.vy = dy / 10;
        player_score++;
        turn = 'moving';
        moving_owner = 'player';
    }
});
let isAiming = false;
let aimStart = { x: 0, y: 0 };
let aimEnd = { x: 0, y: 0 };
canvas.addEventListener('mousedown', (e) => {
    if (turn === 'player' && !player_ball.inHole && !player_ball.isSinking) {
        const rect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const dist = Math.sqrt((mouseX - player_ball.x) ** 2 + (mouseY - player_ball.y) ** 2);
        if (dist < player_ball.radius * 2) {
            isAiming = true;
            aimStart = { x: player_ball.x, y: player_ball.y };
        }
    }
});
canvas.addEventListener('mousemove', (e) => {
    if (isAiming) {
        const rect = canvas.getBoundingClientRect();
        aimEnd = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
});


// --- AI Logic ---
function aiTakeTurn() {
    if (ai_ball.inHole || ai_ball.isSinking) {
        switchTurn();
        return;
    }
    setTimeout(() => {
        createHitEffect(ai_ball.x, ai_ball.y, 'orange');
        const targetX = hole.x + (Math.random() - 0.5) * 40;
        const targetY = hole.y + (Math.random() - 0.5) * 40;
        const dx = ai_ball.x - targetX;
        const dy = ai_ball.y - targetY;
        const distToHole = Math.sqrt(dx*dx + dy*dy);
        const power = Math.min(distToHole / 7, 100) + Math.random() * 5;
        const angle = Math.atan2(dy, dx);
        ai_ball.vx = -Math.cos(angle) * power / 10;
        ai_ball.vy = -Math.sin(angle) * power / 10;
        ai_score++;
        turn = 'moving';
        moving_owner = 'ai';
    }, 1000);
}

// --- Effects ---
function createHitEffect(x, y, color) {
    for (let i = 0; i < 15; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 2 + 1;
        effects.push({
            x, y, 
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 20, // frames
            radius: Math.random() * 2 + 1,
            color
        });
    }
}

// --- Physics & Game Loop ---
function update() {
    effects = effects.filter(p => p.life > 0);
    effects.forEach(p => { p.x += p.vx; p.y += p.vy; p.life--; });

    clouds.forEach(cloud => {
        cloud.x += cloud.vx;
        if (cloud.x > canvas.width + 100) { cloud.x = -200; }
    });

    [player_ball, ai_ball].forEach(ball => {
        if (ball.isSinking) {
            ball.radius -= 0.2;
            if (ball.radius <= 0) {
                ball.inHole = true;
                ball.isSinking = false;
                switchTurn();
            }
        }
    });

    if (turn === 'moving') {
        let active_ball = (moving_owner === 'player') ? player_ball : ai_ball;
        if (active_ball.isSinking) return;

        const speed = Math.sqrt(active_ball.vx**2 + active_ball.vy**2);
        if (speed > minSpeed) {
            active_ball.vx -= (friction * active_ball.vx) / speed;
            active_ball.vy -= (friction * active_ball.vy) / speed;
        } else {
            active_ball.vx = 0;
            active_ball.vy = 0;
            switchTurn();
            return;
        }

        active_ball.x += active_ball.vx;
        active_ball.y += active_ball.vy;

        if (active_ball.x + active_ball.radius > canvas.width) { active_ball.vx *= wall_bounce; active_ball.x = canvas.width - active_ball.radius; }
        else if (active_ball.x - active_ball.radius < 0) { active_ball.vx *= wall_bounce; active_ball.x = active_ball.radius; }
        if (active_ball.y + active_ball.radius > canvas.height) { active_ball.vy *= wall_bounce; active_ball.y = canvas.height - active_ball.radius; }
        else if (active_ball.y - active_ball.radius < horizonY) { active_ball.vy *= wall_bounce; active_ball.y = horizonY + active_ball.radius; }

        const distToHole = Math.sqrt((active_ball.x - hole.x)**2 + (active_ball.y - hole.y)**2);
        if (distToHole < hole.radius && speed < 1.5) {
            active_ball.isSinking = true;
            active_ball.vx = 0;
            active_ball.vy = 0;
        }
    }
}

function switchTurn() {
    if (turn === 'game_over') return;
    if (player_ball.inHole && ai_ball.inHole) {
        turn = 'game_over';
        return;
    }

    const last_owner = moving_owner;
    moving_owner = null;

    if (last_owner === 'player') {
        turn = 'ai';
        if (!ai_ball.inHole && !ai_ball.isSinking) aiTakeTurn();
        else turn = 'player';
    } else if (last_owner === 'ai') {
        turn = 'player';
        if (player_ball.inHole && !ai_ball.isSinking) {
            turn = 'ai';
            aiTakeTurn();
        }
    }
}

// --- Drawing ---
function draw() {
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, canvas.width, horizonY);
    drawTrees();
    drawFlowers();
    drawFence();
    ctx.fillStyle = grassPattern;
    ctx.fillRect(0, horizonY, canvas.width, canvas.height - horizonY);
    drawClouds();
    drawHole();

    if (!player_ball.inHole) drawBall(player_ball);
    if (!ai_ball.inHole) drawBall(ai_ball);
    
    effects.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life / 20;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    });

    if (isAiming) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(aimStart.x, aimStart.y);
        ctx.lineTo(aimEnd.x, aimEnd.y);
        ctx.stroke();
    }
    drawUI();
}

function drawTrees() {
    trees.forEach(tree => {
        const treeHeight = 80 * tree.scale;
        const trunkWidth = 10 * tree.scale;
        const leavesRadius = 30 * tree.scale;
        // Trunk
        ctx.fillStyle = '#A0522D'; // Sienna
        ctx.fillRect(tree.x, horizonY - treeHeight, trunkWidth, treeHeight);
        // Leaves
        ctx.fillStyle = '#006400'; // DarkGreen
        ctx.beginPath();
        ctx.arc(tree.x + trunkWidth / 2, horizonY - treeHeight, leavesRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(tree.x + trunkWidth / 2 - leavesRadius / 2, horizonY - treeHeight + 10, leavesRadius * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(tree.x + trunkWidth / 2 + leavesRadius / 2, horizonY - treeHeight + 10, leavesRadius * 0.8, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawFlowers() {
    flowers.forEach(flower => {
        // Stem
        ctx.strokeStyle = '#3CB371'; // MediumSeaGreen
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(flower.x, horizonY);
        ctx.lineTo(flower.x, horizonY - 10);
        ctx.stroke();
        // Petals
        ctx.fillStyle = flower.color;
        ctx.beginPath();
        ctx.arc(flower.x, horizonY - 15, 5, 0, Math.PI * 2);
        ctx.fill();
        // Center
        ctx.fillStyle = 'yellow';
        ctx.beginPath();
        ctx.arc(flower.x, horizonY - 15, 2, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawFence() {
    const postWidth = 8;
    const postHeight = 20;
    const railHeight = 6;
    const spacing = 35;
    ctx.fillStyle = '#8B4513'; // SaddleBrown
    ctx.fillRect(0, horizonY - postHeight + railHeight / 2, canvas.width, railHeight);
    for (let x = 0; x < canvas.width; x += spacing) {
        ctx.fillRect(x, horizonY - postHeight, postWidth, postHeight);
    }
}

function drawClouds() {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    clouds.forEach(cloud => {
        cloud.parts.forEach(part => {
            ctx.beginPath();
            ctx.arc(cloud.x + part.dx, cloud.y + part.dy, part.r, 0, Math.PI * 2);
            ctx.fill();
        });
    });
}

function drawHole() {
    ctx.fillStyle = 'black';
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, hole.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hole.x, hole.y);
    ctx.lineTo(hole.x, hole.y - 50);
    ctx.stroke();
    ctx.fillStyle = 'red';
    ctx.beginPath();
    ctx.moveTo(hole.x, hole.y - 50);
    ctx.lineTo(hole.x + 20, hole.y - 40);
    ctx.lineTo(hole.x, hole.y - 30);
    ctx.closePath();
    ctx.fill();
}

function drawBall(ball) {
    if (ball.radius <= 0) return;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.arc(ball.x + 3, ball.y + 3, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ball.color;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#333';
    ctx.stroke();
}

function drawUI() {
    ctx.fillStyle = 'black';
    ctx.font = '20px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`Player: ${player_score}`, 20, 30);
    ctx.fillText(`AI: ${ai_score}`, 20, 60);
    ctx.textAlign = 'center';
    if (turn === 'player' && !player_ball.inHole) {
        ctx.fillText('Your Turn', canvas.width / 2, 30);
    } else if (turn === 'ai' && !ai_ball.inHole) {
        ctx.fillText("AI's Turn", canvas.width / 2, 30);
    }
    if (turn === 'game_over') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'white';
        ctx.font = '50px Arial';
        ctx.textAlign = 'center';
        let message = `Player: ${player_score} | AI: ${ai_score}`;
        if (player_score < ai_score) message = 'You Win! ' + message;
        else if (ai_score < player_score) message = 'AI Wins! ' + message;
        else message = 'Draw! ' + message;
        ctx.fillText(message, canvas.width / 2, canvas.height / 2);
    }
}

// --- Main Loop ---
function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// Start the game
gameLoop();
