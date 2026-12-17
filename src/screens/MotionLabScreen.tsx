import React, {useEffect, useState} from 'react';
import {Alert,NativeEventEmitter,NativeModules,Pressable,StyleSheet,Text,View,} from 'react-native';

type MotionSample = {x: number; y: number; z: number; magnitude: number; shaken: boolean};
const emptyMotion: MotionSample = {x: 0, y: 0, z: 0, magnitude: 0, shaken: false};
const motionModule = NativeModules.MotionModule;

export default function MotionLabScreen() {
  const [motion, setMotion] = useState(emptyMotion);
  const [shakeCount, setShakeCount] = useState(0);
  const [tracking, setTracking] = useState(false);
  const [sensorAvailable, setSensorAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    if (!motionModule) {
      setSensorAvailable(false);
      return;
    }
    const emitter = new NativeEventEmitter(motionModule);
    const subscription = emitter.addListener('MotionChanged', (sample: MotionSample) => {
      setMotion(sample);
      if (sample.shaken) setShakeCount(count => count + 1);
    });
    motionModule.isAvailable().then((available: boolean) => setSensorAvailable(available))
      .catch(() => setSensorAvailable(false));
    return () => {
      subscription.remove();
      motionModule.stopTracking().catch(() => undefined);
    };
  }, []);

  const startTracking = async () => {
    try {
      await motionModule.startTracking();
      setTracking(true);
    } catch (error: any) {
      Alert.alert('Motion sensor unavailable', error?.message ?? 'Could not start accelerometer tracking.');
    }
  };

  const stopTracking = async () => {
    try {
      await motionModule.stopTracking();
    } finally {
      setTracking(false);
    }
  };

  return (
    <View style={styles.content}>
      <Text style={styles.title}>Motion tracking</Text>
      {sensorAvailable === false && <Text>Motion sensor is unavailable.</Text>}
      <Text>X: {motion.x.toFixed(2)} m/s²</Text>
      <Text>Y: {motion.y.toFixed(2)} m/s²</Text>
      <Text>Z: {motion.z.toFixed(2)} m/s²</Text>
      <Text>Magnitude: {motion.magnitude.toFixed(2)} m/s²</Text>
      <View style={styles.buttons}>
        <Pressable disabled={tracking || sensorAvailable === false} onPress={startTracking} style={[styles.button, !tracking && styles.enabledButton]}>
          <Text>Start tracking</Text>
        </Pressable>
        <Pressable disabled={!tracking} onPress={stopTracking} style={[styles.button, tracking && styles.enabledButton]}>
          <Text>Stop tracking</Text>
        </Pressable>
      </View>
      <Text>Shake count: {shakeCount}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {flex: 1, padding: 12, gap: 8},
  title: {fontSize: 18, fontWeight: 'bold', marginBottom: 8},
  buttons: {flexDirection: 'row', gap: 8, marginVertical: 8},
  button: {padding: 10, backgroundColor: '#eee'},
  enabledButton: {backgroundColor: '#ddd'},
});
