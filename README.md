# Travel Coordinator (Production Build)

**Concept:** A disposable, shared state app for multi-family cruises.
**Stack:** Vanilla JS, CSS Variables (Tropical Pop Theme).

## Project Structure
- `index.html`: The markup structure.
- `style.css`: The visual theme and responsive styles.
- `app.js`: The application logic (State, Render, Interaction).

## Development Workflow

### 1. Local Development (Testing Changes)
To modify features or fix bugs, run the app locally on your computer.
**Command:**
```bash
./start_server.command
```
*   Opens: [http://localhost:8000/index.html](http://localhost:8000/index.html)
*   **Note:** Because we use Firestore, the data (Agenda/Families) is **Shared Live** with Production. Changes to code (colors, buttons) are local, but changes to *data* (adding an event) will show up for everyone.

### 2. Deployment (Pushing to Production)
When you are ready for the rest of the group to see your code changes (e.g., you added a new feature).
**Command:**
```bash
./deploy_app.command
```
*   This builds and uploads your HTML/JS/CSS to Firebase Hosting.
*   **Production URL:** [https://cruise-6b31e.web.app](https://cruise-6b31e.web.app)
