import Button from "@/components/base-button";
import { colors } from "@/constants/theme";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Camera, useCameraDevice, useCameraPermission, useFrameProcessor } from "react-native-vision-camera";

export default function ScanScreen() {

    const [isCameraActive, setIsCameraActive] = useState(true);
    
    const permission = useCameraPermission();
    const camera = useCameraDevice("back");
    const window = useWindowDimensions();

    const styles = StyleSheet.create({
        main: {
            flex: 1,
        },
        cameraContainer: {
            padding: 16,
            width: "100%",
            height: window.width,
        },
        cameraInnerContainer: {
            borderRadius: 16,
            overflow: "hidden"
        },
        camera: {
            borderRadius: 16,
            width: "100%",
            height: "100%",
        },
        controls: {
            position: "fixed",
            bottom: 0,
            alignSelf: "center"
        },
        controlButton: {
            padding: 16,
            borderRadius: 16,
            backgroundColor: colors.blueGray100
        }
    })

    const frameProcessor = useFrameProcessor(frame => {
        'worklet';
        console.log(`frame: ${frame.width}x${frame.height}`);
        
    }, [])

    useFocusEffect(useCallback(() => {
        permission.requestPermission();
    }, []))

    if (camera == undefined) return(
        <SafeAreaView style={[{
            justifyContent: "center",
            alignItems: "center"
        }, styles.main]}>
            <Text>Camera is loading...</Text>
        </SafeAreaView>
    )
    
    if (!permission.hasPermission) return(
        <SafeAreaView style={[{
            justifyContent: "center",
            alignItems: "center"
        }, styles.main]}>
            <Text>You dont have permissions to open the camera</Text>
        </SafeAreaView>
    )
    
    return(
        <SafeAreaView style={styles.main}>
            <Text style={{alignSelf: "center", padding: 16, fontWeight: "bold"}}>Scan Screen</Text>

            <View style={styles.cameraContainer}>
                <View style={styles.cameraInnerContainer}>
                    <Camera 
                        device={camera} 
                        isActive={isCameraActive} 
                        style={styles.camera}
                        frameProcessor={frameProcessor}
                        pixelFormat="rgb"/>
                </View>
            </View>
            <View style={styles.controls}>
                <Button style={styles.controlButton} onPress={() => setIsCameraActive(!isCameraActive)}>
                    <Text>Toggle Camera</Text>
                </Button>
            </View>
        </SafeAreaView>
    )
}