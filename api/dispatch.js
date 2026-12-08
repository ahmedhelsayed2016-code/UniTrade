import app from "../backend/vercel-app.js";
import { normalizeRequest } from "../backend/vercel-request.js";

export default function handler(req, res) {
    normalizeRequest(req);
    return app(req, res);
}
