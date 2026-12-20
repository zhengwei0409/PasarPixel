import type { RequestHandler } from "express";
import { signPreviews } from "../services/preview.service";

// Sign only at the HTTP boundary. Database records retain stable object URLs.
export const previewUrls: RequestHandler = (_req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) => {
        res.json = json;
        signPreviews(body).then(() => json(body)).catch(next);
        return res;
    };
    next();
};
