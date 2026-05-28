# ResonanceStorm

ResonanceStorm is a collaborative multiplayer WebAR physics simulation game where users interact with a network of coupled pendulums. Built with Vite, Three.js, and Socket.IO, it features a custom 3D Verlet physics engine with elastic collisions and a sleek glassmorphic UI. Players can adjust gravity, inject chaos, and observe wave resonance.

## ✨ Features

- **🌐 WebAR Integration:** Use your mobile device to place pendulums anchored to real-world surfaces via WebXR hit-testing.
- **🤝 Real-Time Multiplayer:** All pendulum placements, properties, and global physics settings are instantly synchronized across all connected clients using WebSockets.
- **⚙️ Advanced Custom Physics Engine:** Features a 3D Verlet integration engine with elastic sphere-to-sphere collision detection and distance constraints.
- **🎨 Premium UI/UX:** A stunning, fully responsive "Glassmorphism" interface with glowing neon accents and dynamic particle effects.
- **🎛️ Interactive Controls:** Adjust global gravity, damping, and spring tension. Click on individual nodes to tweak their mass or inject driving force energy.
- **🪩 Disco Mode:** An easter egg feature that randomizes the laws of physics rapidly, plunging the simulation into chaotic resonance.

## 🛠️ Tech Stack

- **Frontend:** Vite, TypeScript, HTML/CSS
- **3D Rendering & AR:** Three.js, WebXR (`ARButton`)
- **Networking:** Socket.IO Client
- **Backend:** Node.js, Express, Socket.IO Server

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Clone this repository to your local machine.
2. Install the dependencies:
   ```bash
   npm install
   ```

### Running the Application Locally

ResonanceStorm consists of two parts: the Vite frontend dev server and the Node.js WebSocket backend.

1. **Start the Backend Server**
   In one terminal, run the Node.js server using `tsx`:
   ```bash
   npx tsx server/index.ts
   ```
   *(The server will run on `http://localhost:3001`)*

2. **Start the Frontend Dev Server**
   In a second terminal, start the Vite development server:
   ```bash
   npm run dev
   ```
   *(The frontend will run on `http://localhost:5173` or `5174`)*

### Testing AR on Mobile
To test the AR functionality on your phone, ensure your mobile device is connected to the **same local Wi-Fi network** as your computer.
1. Find your computer's local IP address (e.g., `192.168.1.100`).
2. Open your mobile browser and navigate to `http://<YOUR_LOCAL_IP>:5173`.
3. Tap the "Start AR" button at the bottom of the screen.

> **Note:** WebXR requires a secure context. If AR is not working over HTTP on your local network, you may need to use tools like `ngrok` or configure Vite for local HTTPS.

## 🎮 How to Play

- **Desktop Mode:** Click and drag to orbit the camera. Press the **`p`** key on your keyboard to spawn new pendulums manually.
- **AR Mode:** Point your camera at a flat surface until the cyan reticle appears, then tap the screen to place a pendulum. Successive pendulums will automatically connect with virtual springs.
- **Node Configuration:** Click (or tap) on any pendulum to open the **Node Properties** context menu, allowing you to change its mass or apply an oscillating driving force.
- **Global Settings:** Use the left sidebar to tweak Gravity, Damping, and Spring Tension in real time. Click **"Clear Scene"** to reset the simulation.

## 🏗️ Project Architecture

\`\`\`text
├── src/
│   ├── main.ts              # Entry point, UI interaction, and spawn logic
│   ├── style.css            # Glassmorphism UI and application styling
│   ├── physics/
│   │   └── engine.ts        # Custom 3D Verlet integration and collisions
│   ├── rendering/
│   │   └── scene.ts         # Three.js scene setup, materials, particles, and WebXR
│   └── network/
│       └── client.ts        # Socket.IO client state synchronization
├── server/
│   └── index.ts             # Express & Socket.IO server for multiplayer broadcasting
├── index.html               # Main HTML template
└── package.json             # Dependencies and scripts
\`\`\`

## 📝 License

This project was built during a hackathon and is provided as-is. Feel free to fork, modify, and expand upon the physics engine!
