import { Environment } from "@/constants/environment";
import { Cache, CacheContext } from "@/context/cache-context";
import { ReactNode, useState } from "react";

export interface CacheContextProviderProps {
    children?: ReactNode;
}

export function CacheProvider(props: CacheContextProviderProps) {
    const [data, setData] = useState<Cache>({
        apiUrl: Environment.API_URL,
        setApiUrl: (value) => {
            setData({...data, apiUrl: value})
        }
     })
    
    return (
        <CacheContext.Provider value={data}>
            {props.children}
        </CacheContext.Provider>
    )
}