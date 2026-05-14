import { colors } from "@/constants/theme";
import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function DashboardScreen() {
    const router = useRouter();

    const styles = StyleSheet.create({
        main: {
            flex: 1,
        },
        title: {
            fontWeight: "bold",
            fontSize: 24,
            padding: 16,
        },
        content: {
            paddingHorizontal: 16,
            flex: 1,
            backgroundColor: "green",
        },
        stocksData: {
            backgroundColor: colors.blueGray100,
            padding: 16,
            borderRadius: 16,
        },
        stocksDataValue: {
            fontWeight: "700",
            fontSize: 24,
            alignSelf: "flex-end"
        },
        stockDataValueContainer: {
            flexDirection: "row",
            gap: 8,
            alignItems: "flex-end",
        },
        stockValueTitle: {
        },
        stockValueSuffix: {
            opacity: 0.5,
            alignSelf: "flex-end",
            paddingBottom: 4
        }
    })

    return (
        <SafeAreaView style={styles.main}>
            <Text style={styles.title}>Dashboard</Text>

            <View style={styles.content}>
                <View style={{ backgroundColor: "yellow", height: 64 }}>
                    <Text>Stocks</Text>
                    <View style={{ flexDirection: "row", gap: 8, backgroundColor: "red", height: 64 }}>
                        <View style={styles.stocksData}>
                            <Text style={styles.stockValueTitle}>Ripe Mangoes</Text>
                            <View style={styles.stockDataValueContainer}>
                                <Text style={styles.stocksDataValue}>200</Text>
                                <Text style={styles.stockValueSuffix}>pcs</Text>
                            </View>
                        </View>

                    </View>
                </View>

            </View>

        </SafeAreaView>
    )
}