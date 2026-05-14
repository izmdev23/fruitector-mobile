import { CacheProvider } from "@/providers/CacheProvider";
import { CustomAlertProvider, useCustomAlert } from "@/providers/CustomAlertProvider";
import { Stack, useRouter } from "expo-router";
import { StatusBar, BackHandler } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { useEffect } from "react";

function AppContent() {
    const router = useRouter();
    const { showAlert } = useCustomAlert();

    useEffect(() => {
        const backAction = () => {
            if (!router.canGoBack()) {
                showAlert('Exit App', 'Are you sure you want to exit?', [
                    {
                        text: 'Cancel',
                        style: 'cancel',
                    },
                    { 
                        text: 'Yes', 
                        style: 'destructive',
                        onPress: () => BackHandler.exitApp() 
                    },
                ]);
                return true;
            }
            return false;
        };

        const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
        return () => backHandler.remove();
    }, [router, showAlert]);

    return (
        <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index"/>
        </Stack>
    );
}

export default function MainLayout() {
    return(
        <GestureHandlerRootView style={{ flex: 1 }}>
            <BottomSheetModalProvider>
                <CustomAlertProvider>
                    <CacheProvider>
                        <AppContent />
                        <StatusBar barStyle={"dark-content"}/>
                    </CacheProvider>
                </CustomAlertProvider>
            </BottomSheetModalProvider>
        </GestureHandlerRootView>
    )
}