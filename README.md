# Native Plant App (MERN Stack)

A full-stack MERN (MongoDB, Express, React, Node.js) web application for exploring native plants, filtering by growing conditions, managing authentication and administrative plant records, planning a native garden, and recording field/care notes.

## Key Features
- **Plant Catalog, Search & Filtering:** Search plants by name, scientific name, or soil; filter by sunlight, soil, and bloom season; sort results; and toggle favorites.
- **Garden Planner & Care Notes:** Build a custom garden list with live summary metrics (total plants, average height, sunlight breakdown) and add/view care or field notes per plant.
- **Authentication & Input Validation:** User registration, login, logout, token-based protected routes, and client/server input validation.
- **Administrative Portal:** Protected create, read, update, and delete (CRUD) management for plant records.

## Tech Stack
- **Frontend:** React, JSX, JavaScript, HTML, CSS
- **Backend:** Node.js, Express.js, REST API, Middleware
- **Database:** MongoDB (Mongoose)
- **Tools:** VS Code / GitHub Codespaces, Git, GitHub, Environment Variables (`.env`)

## Architecture
React (UI, State, Forms, Event Handling)
  -> HTTP Requests (fetch / JSON)
Express / Node.js (REST Routes, Validation, Auth Middleware)
  -> Mongoose
MongoDB (Plants & Users Collections)

## Setup & Running Locally
1. Create a `.env` file in the root folder (do not commit `.env` to GitHub):
   ```env
   PORT=5000
   AUTH_SECRET=your_secret_key
