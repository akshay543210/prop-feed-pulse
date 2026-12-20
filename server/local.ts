import { local } from "./http.js";
import handler from "../api/index.js";
local(handler).listen(Number(process.env.PORT || 8080), "0.0.0.0");
