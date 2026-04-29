import Button from "@/components/base-button";
import { useRouter } from "expo-router";
import { Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function MainIndexScreen() {
    const router = useRouter();
    
    return(
        <SafeAreaView>
            <Text>Index Screen</Text>
            <Button onPress={() => router.push("/scan/scan")}>
                <Text>To Scan Screen</Text>
            </Button>
        </SafeAreaView>
    )
}