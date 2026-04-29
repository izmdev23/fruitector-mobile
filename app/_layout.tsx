import { Stack } from "expo-router";
import { StatusBar } from "react-native";

export default function MainLayout() {
    return(
    <>
        <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index"/>
        </Stack>
        <StatusBar barStyle={"dark-content"}/>
    </>
    )
}