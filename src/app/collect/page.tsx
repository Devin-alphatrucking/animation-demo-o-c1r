import { AREAS } from "@/lib/config/areas";
import { CATEGORIES } from "@/lib/config/categories";
import { GooglePlacesCollector } from "@/lib/collectors/google-places";
import { JustdialCollector } from "@/lib/collectors/justdial";
import CollectClient from "./collect-client";

export default function CollectPage() {
  return (
    <CollectClient
      areas={AREAS.map(({ id, name, zone, priority }) => ({ id, name, zone, priority: !!priority }))}
      categories={CATEGORIES.map(({ id, label }) => ({ id, label }))}
      sourceStatus={{
        GOOGLE: new GooglePlacesCollector().unavailableReason(),
        JUSTDIAL: new JustdialCollector().unavailableReason(),
      }}
    />
  );
}
