// Registers "@/" resolution, and nothing else.
//
// SEPARATE FROM `test-alias-only.mjs` ON PURPOSE. That file does this and then
// sets DAALI_NO_LIVE_READER=1, because no test process may make a billable
// call. The comparison harness needs the alias resolution and IS the one
// script allowed to call - when Daaliyah has authorized it - so it loads this
// one instead.

import { register } from "node:module";

register("./test-alias-loader.mjs", import.meta.url);
