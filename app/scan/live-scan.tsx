import { apiClient, getApiBaseUrl } from "@/api/client";
import Button from "@/components/base-button";
import BoundingBox from "@/components/bounding-box";
import { colors } from "@/constants/theme";
import { useCache } from "@/hooks/use-cache";
import * as Crypto from "expo-crypto";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Camera, useCameraDevice, useCameraPermission, useFrameProcessor } from "react-native-vision-camera";
import { useRunOnJS, useSharedValue } from "react-native-worklets-core";
import { crop } from "vision-camera-cropper";

export const RipenessClassNames = ["Unripe", "Ripe"];
export const HealthClassNames = ["Healthy", "Defect"];


export interface InferencePayload {
    b64: string;
    width: number;
    height: number;
}

export interface InferenceResult {
    conf: number[];
    cls: number[];
    xyxy: number[][];
    xywh: number[][];
    xyxyn: number[][];
    ids: number[];
    counted: boolean[];
}

type ScanMode = "Ripeness" | "Health";

const RIPENESS_SCAN_ENDPOINT = "/ws/detect/ripeness";
const HEALTH_SCAN_ENDPOINT = "/ws/detect/health";
const REQUEST_INTERVAL = 1000 / 8;
const IMG_INPUT = 640;
const IMG_INPUT_HALF = IMG_INPUT / 2;

export default function ScanScreen() {

    const cache = useCache();
    const { sessionId } = useLocalSearchParams<{ sessionId: string }>();

    const [isCameraActive, setIsCameraActive] = useState(true);
    const [isStreaming, setisStreaming] = useState(false);
    const ripenessWebSocketRef = useRef<WebSocket | null>(null);
    const healthWebSocketRef = useRef<WebSocket | null>(null);
    const [ripenessConnected, setRipenessConnected] = useState(false);
    const [healthConnected, setHealthConnected] = useState(false);
    const socketMessage = ripenessConnected && healthConnected ? "Connected" : "Disconnected";
    const [scanMode, setScanMode] = useState<ScanMode>("Ripeness");
    const scanModeShared = useSharedValue<ScanMode>("Ripeness");
    const [prevRipenessInference, setPrevRipenessInference] = useState<InferenceResult | undefined>();
    const [prevHealthInference, setPrevHealthInference] = useState<InferenceResult | undefined>();

    // Session totals — always fetched from the API, never invented client-side
    const [totalRipe, setTotalRipe] = useState(0);
    const [totalUnripe, setTotalUnripe] = useState(0);
    const [totalHealthy, setTotalHealthy] = useState(0);
    const [totalDefect, setTotalDefect] = useState(0);
    const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

    const isStreamingShared = useSharedValue(isStreaming);
    const previousRequestTime = useSharedValue(Date.now());
    const permission = useCameraPermission();
    const camera = useCameraDevice("back");
    const sendFrametoApi = useRunOnJS((b64: string, width: number, height: number, mode: ScanMode) => {
        const payload: InferencePayload = {
            b64: b64,
            width: width,
            height: height
        };

        if (mode === "Ripeness") {
            const ripenessWebSocket = ripenessWebSocketRef.current;
            if (!ripenessWebSocket || ripenessWebSocket.readyState !== WebSocket.OPEN) return;
            ripenessWebSocket.send(JSON.stringify(payload));
        }
        else if (mode === "Health") {
            const healthWebSocket = healthWebSocketRef.current;
            if (!healthWebSocket || healthWebSocket.readyState !== WebSocket.OPEN) return;
            healthWebSocket.send(JSON.stringify(payload));
        }
    }, []);

    const styles = StyleSheet.create({
        main: {
            flex: 1,
        },
        cameraContainer: {
            padding: 16,
            width: "100%",
            flex: 1,
        },
        cameraInnerContainer: {
            borderRadius: 16,
            overflow: "hidden"
        },
        streamState: {
            position: "absolute",
            top: 0,
            left: 0,
            padding: 8,
            backgroundColor: colors.green100,
            borderRadius: 9999,
            margin: 8,
        },
        camera: {
            borderRadius: 16,
            width: "100%",
            height: "100%",
        },
        controls: {
            position: "fixed",
            bottom: 0,
            alignSelf: "center",
            flexDirection: "row",
            gap: 16,
            padding: 16
        },
        controlButton: {
            padding: 16,
            borderRadius: 99999,
            backgroundColor: colors.blueGray100,
            alignItems: "center",
            justifyContent: "center",
        },
        streamingButton: {
            backgroundColor: isStreaming ? colors.green100 : colors.blueGray100
        },
        controlIcon: {
            width: 28,
            height: 28,
            objectFit: "contain"
        },
        liveCountOverlay: {
            position: "absolute",
            bottom: 12,
            left: 12,
            right: 12,
        },
        countRow: {
            flexDirection: "row",
            gap: 8,
            justifyContent: "space-between",
        },
        countBadge: {
            flex: 1,
            borderRadius: 12,
            paddingVertical: 8,
            paddingHorizontal: 4,
            alignItems: "center",
        },
        countValue: {
            fontSize: 20,
            fontWeight: "bold",
            color: "#fff",
        },
        countLabel: {
            fontSize: 11,
            color: "#fff",
            fontWeight: "600",
            marginTop: 2,
        },
        topChipsRow: {
            flexDirection: "row",
            gap: 6,
            paddingHorizontal: 16,
            paddingBottom: 8,
            flexWrap: "nowrap",
            justifyContent: "space-between",
        },
        chip: {
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 9999,
            gap: 4,
        },
        chipText: {
            fontSize: 12,
            fontWeight: "700",
            color: "#fff",
        },
    })

    const toggleStream = () => {
        setisStreaming(!isStreaming);
        isStreamingShared.value = !isStreamingShared.value;
        // console.log("Toggled stream to", isStreamingShared.value);
    }

    const toggleScanMode = (mode: ScanMode) => {
        setScanMode(mode);
        scanModeShared.value = mode;
    }

    const frameProcessor = useFrameProcessor(frame => {
        'worklet';
        if (isStreamingShared.value === false) return;
        const now = Date.now();
        if (now - previousRequestTime.value < REQUEST_INTERVAL) return;

        const squareSize = Math.min(frame.width, frame.height);

        const widthPercent = (squareSize / frame.width) * 100;
        const heightPercent = (squareSize / frame.height) * 100;

        const cropRegion = {
            left: (100 - widthPercent) / 2,
            top: (100 - heightPercent) / 2,
            width: widthPercent,
            height: heightPercent
        };

        const cropped = crop(frame, {
            includeImageBase64: true,
            cropRegion: cropRegion
        });

        const b64 = cropped.base64;
        if (b64 == undefined) return;

        const finalPixelWidth = Math.round((cropRegion.width / 100) * frame.width);
        const finalPixelHeight = Math.round((cropRegion.height / 100) * frame.height);
        sendFrametoApi(b64, finalPixelWidth, finalPixelHeight, scanModeShared.value);
        previousRequestTime.value = now;
    }, [sendFrametoApi])

    // init
    useFocusEffect(useCallback(() => {
        let ripenessWebSocket: WebSocket | null = null;
        let healthWebSocket: WebSocket | null = null;

        const setupWebSockets = async () => {
            const token = await SecureStore.getItemAsync('access_token');
            const apiBaseUrl = await getApiBaseUrl();
            const wsBaseUrl = apiBaseUrl.replace(/^http/, 'ws');
            const queryParams = `?session_id=${sessionId}&token=${token}`;

            ripenessWebSocket = new WebSocket(`${wsBaseUrl}${RIPENESS_SCAN_ENDPOINT}${queryParams}`);
            ripenessWebSocketRef.current = ripenessWebSocket;

            ripenessWebSocket.addEventListener('open', (ev) => {
                console.log("Connected to ripeness scan server.");
                setRipenessConnected(true);
            })
            ripenessWebSocket.addEventListener('close', (ev) => {
                console.log("Disconnected from ripeness scan server.");
                setRipenessConnected(false);
            })
            ripenessWebSocket.addEventListener('error', (ev) => {
                console.error(`An error occured during ripeness scanning.`, ev);
                setRipenessConnected(false);
            })
            ripenessWebSocket.addEventListener('message', (ev) => {
                const result: InferenceResult = JSON.parse(ev.data);
                console.log("Ripeness scan result:", result);
                setPrevRipenessInference(result);
            })

            healthWebSocket = new WebSocket(`${wsBaseUrl}${HEALTH_SCAN_ENDPOINT}${queryParams}`);
            healthWebSocketRef.current = healthWebSocket;

            healthWebSocket.addEventListener('open', (ev) => {
                console.log("Connected to health scan server.");
                setHealthConnected(true);
            })
            healthWebSocket.addEventListener('close', (ev) => {
                console.log("Disconnected from health scan server.");
                setHealthConnected(false);
            })
            healthWebSocket.addEventListener('error', (ev) => {
                console.error(`An error occured during health scanning.`, ev);
                setHealthConnected(false);
            })
            healthWebSocket.addEventListener('message', (ev) => {
                const result: InferenceResult = JSON.parse(ev.data);
                setPrevHealthInference(result);
            })
        };

        permission.requestPermission();
        setupWebSockets();

        // Fetch initial session counts from API
        const fetchCounts = async () => {
            const res = await apiClient<any>(`/v1/scan-session/${sessionId}`, { method: 'GET' });
            if (res.status === 200 && res.data) {
                setTotalRipe(res.data.ripe_count || 0);
                setTotalUnripe(res.data.unripe_count || 0);
                setTotalHealthy(res.data.healthy_count || 0);
                setTotalDefect(res.data.defect_count || 0);
            }
        };
        fetchCounts();

        return () => {
            if (ripenessWebSocket) {
                ripenessWebSocket.close();
                ripenessWebSocketRef.current = null;
            }
            if (healthWebSocket) {
                healthWebSocket.close();
                healthWebSocketRef.current = null;
            }
        }

    }, [sessionId]));

    // Poll API for session counts while streaming, stop when not streaming
    useEffect(() => {
        if (isStreaming) {
            pollIntervalRef.current = setInterval(async () => {
                const res = await apiClient<any>(`/v1/scan-session/${sessionId}`, { method: 'GET' });
                if (res.status === 200 && res.data) {
                    setTotalRipe(res.data.ripe_count || 0);
                    setTotalUnripe(res.data.unripe_count || 0);
                    setTotalHealthy(res.data.healthy_count || 0);
                    setTotalDefect(res.data.defect_count || 0);
                }
            }, 3000);
        } else {
            setPrevRipenessInference(undefined);
            setPrevHealthInference(undefined);
            if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
                pollIntervalRef.current = null;
            }
        }
        return () => {
            if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
                pollIntervalRef.current = null;
            }
        };
    }, [isStreaming, sessionId])

    // Current-frame counts (for bottom badge — mode filtered)
    const ripeCount = prevRipenessInference?.cls.filter(c => c === 1).length ?? 0;
    const unripeCount = prevRipenessInference?.cls.filter(c => c === 0).length ?? 0;
    const healthyCount = prevHealthInference?.cls.filter(c => c === 0).length ?? 0;
    const defectCount = prevHealthInference?.cls.filter(c => c === 1).length ?? 0;

    // Active inference + bounding box color for current scan mode
    const activeInference = scanMode === "Ripeness" ? prevRipenessInference : prevHealthInference;


    if (camera == undefined) return (
        <SafeAreaView style={[{
            justifyContent: "center",
            alignItems: "center"
        }, styles.main]}>
            <Text>Camera is loading...</Text>
        </SafeAreaView>
    )

    if (!permission.hasPermission) return (
        <SafeAreaView style={[{
            justifyContent: "center",
            alignItems: "center"
        }, styles.main]}>
            <Text>You dont have permissions to open the camera</Text>
        </SafeAreaView>
    )

    return (
        <SafeAreaView style={styles.main}>
            <Text style={{ alignSelf: "center", padding: 16, fontWeight: "bold" }}>Scan Screen</Text>

            {/* Top total chips row */}
            <View style={styles.topChipsRow}>
                <View style={[styles.chip, { backgroundColor: colors.yellow500 }]}>
                    <Text style={[styles.chipText, { color: '#333' }]}>Ripe  {totalRipe}</Text>
                </View>
                <View style={[styles.chip, { backgroundColor: colors.green500 }]}>
                    <Text style={styles.chipText}>Unripe  {totalUnripe}</Text>
                </View>
                <View style={[styles.chip, { backgroundColor: colors.blue500 }]}>
                    <Text style={styles.chipText}>Healthy  {totalHealthy}</Text>
                </View>
                <View style={[styles.chip, { backgroundColor: colors.red500 }]}>
                    <Text style={styles.chipText}>Defect  {totalDefect}</Text>
                </View>
            </View>

            <View style={styles.cameraContainer}>
                <View style={styles.cameraInnerContainer}>
                    <Camera
                        device={camera}
                        isActive={isCameraActive}
                        style={styles.camera}
                        frameProcessor={frameProcessor}
                        pixelFormat="yuv" />
                    {
                        activeInference?.xywh != undefined ? activeInference.xyxyn.map((e, i) => {
                            const cls = activeInference.cls[i];
                            const conf = activeInference.conf[i];
                            const ids = activeInference.ids[i];
                            const counted = activeInference.counted?.[i] ?? false;
                            if (scanMode === "Ripeness") {
                                const boxColor = cls === 1 ? colors.yellow500 : colors.green500;
                                return <BoundingBox key={Crypto.randomUUID()} ids={ids} conf={conf} cls={RipenessClassNames[cls]} color={boxColor} xyxy={e} counted={counted} />
                            } else {
                                const boxColor = cls === 0 ? colors.blue500 : colors.red500;
                                return <BoundingBox key={Crypto.randomUUID()} ids={ids} conf={conf} cls={HealthClassNames[cls]} color={boxColor} xyxy={e} counted={counted} />
                            }
                        }) : <></>
                    }
                    <View style={styles.streamState}>
                        <Text>{socketMessage}</Text>
                    </View>
                    {/* Bottom live-frame count overlay \u2014 mode filtered */}
                    <View style={styles.liveCountOverlay}>
                        <View style={styles.countRow}>
                            {scanMode === "Ripeness" ? (<>
                                <View style={[styles.countBadge, { backgroundColor: colors.yellow500 + 'CC' }]}>
                                    <Text style={[styles.countValue, { color: '#333' }]}>{ripeCount}</Text>
                                    <Text style={[styles.countLabel, { color: '#333' }]}>Ripe</Text>
                                </View>
                                <View style={[styles.countBadge, { backgroundColor: colors.green500 + 'CC' }]}>
                                    <Text style={styles.countValue}>{unripeCount}</Text>
                                    <Text style={styles.countLabel}>Unripe</Text>
                                </View>
                            </>) : (<>
                                <View style={[styles.countBadge, { backgroundColor: colors.blue500 + 'CC' }]}>
                                    <Text style={styles.countValue}>{healthyCount}</Text>
                                    <Text style={styles.countLabel}>Healthy</Text>
                                </View>
                                <View style={[styles.countBadge, { backgroundColor: colors.red500 + 'CC' }]}>
                                    <Text style={styles.countValue}>{defectCount}</Text>
                                    <Text style={styles.countLabel}>Defect</Text>
                                </View>
                            </>)}
                        </View>
                    </View>
                </View>
            </View>
            <View style={styles.controls}>
                <Button
                    onPress={() => {
                        if (scanMode === "Ripeness") toggleScanMode("Health");
                        else toggleScanMode("Ripeness");
                    }}
                    style={[styles.controlButton, {
                        flex: 1,
                    }]}>
                    <Text>{scanMode} Mode</Text>
                </Button>
                <Button style={styles.controlButton} onPress={() => setIsCameraActive(!isCameraActive)}>
                    {
                        isCameraActive ?
                            <Image source={require("@/assets/icons/close-camera.svg")} style={styles.controlIcon} /> :
                            <Image source={require("@/assets/icons/open-camera.svg")} style={styles.controlIcon} />
                    }
                </Button>
                <Button style={[styles.controlButton, styles.streamingButton]} onPress={() => toggleStream()}>
                    {
                        isStreaming ?
                            <Image source={require("@/assets/icons/pause.svg")} style={styles.controlIcon} /> :
                            <Image source={require("@/assets/icons/play.svg")} style={styles.controlIcon} />
                    }
                </Button>
            </View>
        </SafeAreaView>
    )
}