import { StyleSheet, Text, View, ViewProps } from "react-native";

export interface BoundingBoxProps extends ViewProps {
    color: string;
    xyxy: number[];
    ids: number;
    conf: number;
    cls: string;
    counted?: boolean;
}   


export default function BoundingBox(props: BoundingBoxProps) {
    const styles = StyleSheet.create({
        main: {
            borderColor: props.color,
            borderWidth: 2,
            position: "absolute",
            left: `${props.xyxy[0] * 100}%`,
            top: `${props.xyxy[1] * 100}%`,
            width: `${(props.xyxy[2] - props.xyxy[0]) * 100}%`,
            height: `${(props.xyxy[3] - props.xyxy[1]) * 100}%`,
            backgroundColor: "transparent",
            zIndex: 5,
            borderRadius: 8,
            padding: 4
        },
        cls: {
            position: "absolute",
            top: 0,
            left: 0,
            fontSize: 16,
            color: props.color,
            fontWeight: "bold",
        },
        counted: {
            position: "absolute",
            bottom: 0,
            left: 0,
            fontSize: 11,
            color: props.color,
            fontWeight: "700",
            backgroundColor: "rgba(0,0,0,0.45)",
            paddingHorizontal: 4,
            paddingVertical: 1,
            borderRadius: 4,
        }
    })
    
    return(
        <View style={styles.main}>
            <View style={{position: "relative"}}>
                <Text style={styles.cls}>{props.cls} {(props.conf * 100).toFixed(0)}%</Text>
            </View>
            {props.counted && (
                <Text style={styles.counted}>Counted</Text>
            )}
        </View>
    )
}