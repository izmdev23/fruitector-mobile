import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { Colors } from "../constants/theme";

export default function MainIndexScreen() {
    const [isLoading, setIsLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    useEffect(() => {
        async function checkAuth() {
            try {
                const token = await SecureStore.getItemAsync("access_token");
                setIsAuthenticated(!!token);
            } catch (error) {
                console.error("Auth check failed", error);
            } finally {
                setIsLoading(false);
            }
        }
        checkAuth();
    }, []);

    if (isLoading) {
        return (
            <View style={styles.container}>
                <ActivityIndicator size="large" color={Colors.light.tint} />
            </View>
        );
    }

    if (isAuthenticated) {
        return <Redirect href="/(tabs)/" />;
    } else {
        return <Redirect href="/(auth)/login" />;
    }
}

const styles = StyleSheet.create({
    container: {
        flex: 1, 
        justifyContent: "center", 
        alignItems: "center",
        backgroundColor: Colors.light.background
    }
});