import {
    getSessionAccount
} from "../middleware/requireAccount.js";

export function requestData(req) {
    return {
        body: req.body,
        params: req.params,
        query: req.query,
        studentId: req.student?._id,
        sessionAccount: () => getSessionAccount(req)
    };
}