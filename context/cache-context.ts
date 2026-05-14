import { createContext } from "react";

export interface Cache {
    apiUrl: string;
    setApiUrl: (value: string) => void;
}

export const CacheContext = createContext<Cache | null>(null);