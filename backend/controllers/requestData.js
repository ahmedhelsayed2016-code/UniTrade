import {
    getSessionStudent
} from "../middleware/requireStudent.js";

export function requestData(req) {
    return {
        body: req.body,
        params: req.params,
        query: req.query,
        studentId: req.student?._id,
        sessionStudent: () => getSessionStudent(req)
    };
}