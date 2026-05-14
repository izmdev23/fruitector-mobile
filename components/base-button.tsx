import { theme } from "@/constants/theme";
import { Pressable, PressableProps, StyleSheet } from "react-native";

export interface ButtonProps extends PressableProps {

}

export default function Button(props: ButtonProps) {
    
    const styles = StyleSheet.create({
        button: {
            paddingVertical: 8,
            paddingHorizontal: 16,
            overflow: "hidden"
        }
    })
    
    return(
        <Pressable
        style={styles.button}
        android_ripple={{
            foreground: true,
            color: theme.light.text + theme.light.transparent
        }}
        {...props}>
            {props.children}
        </Pressable>
    )
}