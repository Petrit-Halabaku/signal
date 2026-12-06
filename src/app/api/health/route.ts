import { healthResponse } from "../../../features/operations";
import { probeReadiness } from "../../../server/persistence/readiness";

export const dynamic = "force-dynamic";

export function GET() {
  return healthResponse(probeReadiness);
}
