import { useEffect, useState } from "react";
import { watchRiderLocations } from "../lib/api";

// Live driver positions for the dispatch map: { [riderId]: { lat, lng, at } }.
// Updates every few seconds while a map is open.
const useRiderLocations = () => {
  const [fixes, setFixes] = useState({});
  useEffect(
    () =>
      watchRiderLocations((list) =>
        setFixes(Object.fromEntries(list.map((fix) => [fix.riderId, fix]))),
      ),
    [],
  );
  return fixes;
};

export default useRiderLocations;
