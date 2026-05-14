import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { RefObject, useEffect } from 'react';
import { BackHandler } from 'react-native';

export function useBottomSheetBackHandler(
  bottomSheetRef: RefObject<BottomSheetModal>,
  isOpen: boolean,
  setIsOpen: (isOpen: boolean) => void
) {
  useEffect(() => {
    const handleBackPress = () => {
      if (isOpen) {
        bottomSheetRef.current?.dismiss();
        setIsOpen(false);
        return true;
      }
      return false;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      handleBackPress
    );

    return () => backHandler.remove();
  }, [isOpen, bottomSheetRef, setIsOpen]);
}
