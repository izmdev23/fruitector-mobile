import { Stack } from "expo-router";
import { Text, View } from "react-native";

export default function DashboardLayout() {
    return(
        <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="main" options={{ header: () => <Header/>, headerShown: false }}/>
        </Stack>
    )
}

function Header() {
    return (
        <View>
            <Text>Dashboard</Text>
        </View>
    )
}