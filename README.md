# 3D Maze Navigator

A first-person 3D maze game built with Three.js featuring procedural maze generation, collision detection, and pathfinding.

## Features

### Core Features
- **Procedural Maze Generation**: 10x10 maze generated using recursive backtracking algorithm
- **WASD Controls**: 
  - W/S - Move forward/backward
  - A/D - Rotate left/right
- **Collision Detection**: Smooth collision detection with walls
- **Goal Object**: Golden cylinder to reach at the end of the maze
- **Mini-map**: Real-time minimap showing player position and goal location

### Bonus Features
- **Enhanced Materials**: Realistic materials for walls and floor with shadows and lighting
- **Pathfinding Algorithm**: A* pathfinding algorithm for auto-navigation (Press P)
- **Timing and Scoring**: 
  - Timer tracks elapsed time
  - Score system based on completion time (10,000 - time * 10)

## How to Play

1. Open `index.html` in a modern web browser
2. Use WASD keys to navigate:
   - **W** - Move forward
   - **S** - Move backward
   - **A** - Rotate left
   - **D** - Rotate right
3. Navigate through the maze to reach the golden goal
4. Press **R** to reset the game
5. Press **P** to toggle auto pathfinding mode

## Technical Details

- **Engine**: Three.js (WebGL)
- **Maze Algorithm**: Recursive Backtracking
- **Pathfinding**: A* Algorithm
- **Collision Detection**: Grid-based with margin checking
- **Rendering**: Real-time 3D rendering with shadows and fog

## Browser Requirements

- Modern browser with WebGL support
- ES6 modules support
- JavaScript enabled

## File Structure

```
mazenavigator/
├── index.html    # Main HTML file
├── style.css     # UI styling
├── game.js       # Game logic and Three.js code
└── README.md     # This file
```

