import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { ActivityIndicator, View } from 'react-native';

import LoginScreen from '../screens/LoginScreen';
import SignUpScreen from '../screens/SignUpScreen';
import HomeScreen from '../screens/HomeScreen';
import LibraryScreen from '../screens/LibraryScreen';
import NoteUploadScreen from '../screens/NoteUploadScreen';
import SummaryScreen from '../screens/SummaryScreen';
import SimplifierScreen from '../screens/SimplifierScreen';
import QuizScreen from '../screens/QuizScreen';
import FlashcardScreen from '../screens/FlashcardScreen';
import SettingsScreen from '../screens/SettingsScreen';
import StatsScreen from '../screens/StatsScreen';

const Stack = createNativeStackNavigator();

import MainTabNavigator from './MainTabNavigator';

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
                        {/* The Key Change: MainTabs handles Home, Library, Settings, etc */}
                        <Stack.Screen name="MainTabs" component={MainTabNavigator} options={{ headerShown: false }} />

                        {/* Nested screens (details, upload, etc) sit on top of tabs */}
                        <Stack.Screen name="NoteUpload" component={NoteUploadScreen} options={{ title: 'Upload Note' }} />
                        <Stack.Screen name="Summary" component={SummaryScreen} options={{ title: 'AI Summary' }} />
                        <Stack.Screen name="Simplifier" component={SimplifierScreen} options={{ title: 'Concept Simplifier' }} />
                        <Stack.Screen name="Quiz" component={QuizScreen} options={{ title: 'Practice Mode' }} />
                        <Stack.Screen name="Flashcards" component={FlashcardScreen} options={{ title: 'Flashcards' }} />
                        <Stack.Screen name="Stats" component={StatsScreen} options={{ headerShown: false }} />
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
