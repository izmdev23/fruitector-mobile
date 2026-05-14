import { CacheContext } from "@/context/cache-context";
import { CacheProvider } from "@/providers/CacheProvider";
import { useContext } from "react";

export function useCache() {
    const context = useContext(CacheContext);

    if (context == undefined) throw new Error(`${useCache.name} must be used inside ${CacheProvider.name}`);
    return context;
}