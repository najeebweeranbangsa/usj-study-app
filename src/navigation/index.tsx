import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { ActivityIndicator, View } from 'react-native';

import LoginScreen from '../screens/LoginScreen';
import SignUpScreen from '../screens/SignUpScreen';
import HomeScreen from '../screens/HomeScreen';
import NoteUploadScreen from '../screens/NoteUploadScreen';
import SummaryScreen from '../screens/SummaryScreen';
import SimplifierScreen from '../screens/SimplifierScreen';
import QuizScreen from '../screens/QuizScreen';
import FlashcardScreen from '../screens/FlashcardScreen';
import SettingsScreen from '../screens/SettingsScreen';

const Stack = createNativeStackNavigator();

export default function RootNavigator() {
    const { session, loading } = useAuth();

    if (loading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" />
            </View>
        );
    }

    return (
        <NavigationContainer>
            <Stack.Navigator>
                {session ? (
                    <>
                        <Stack.Screen name="Home" component={HomeScreen} />
                        <Stack.Screen name="NoteUpload" component={NoteUploadScreen} options={{ title: 'Upload Note' }} />
                        <Stack.Screen name="Summary" component={SummaryScreen} options={{ title: 'AI Summary' }} />
                        <Stack.Screen name="Simplifier" component={SimplifierScreen} options={{ title: 'Concept Simplifier' }} />
                        <Stack.Screen name="Quiz" component={QuizScreen} options={{ title: 'Quiz Creator' }} />
                        <Stack.Screen name="Flashcards" component={FlashcardScreen} options={{ title: 'Flashcards' }} />
                        <Stack.Screen name="Settings" component={SettingsScreen} options={{ headerShown: false }} />
                    </>
                ) : (
                    <>
                        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
                        <Stack.Screen name="SignUp" component={SignUpScreen} options={{ headerShown: false }} />
                    </>
                )}
            </Stack.Navigator>
        </NavigationContainer>
    );
}
