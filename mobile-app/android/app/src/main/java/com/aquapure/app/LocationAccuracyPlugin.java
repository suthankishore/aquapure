package com.aquapure.app;

import android.app.Activity;
import android.content.IntentSender;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.api.ResolvableApiException;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.LocationSettingsRequest;
import com.google.android.gms.location.Priority;

@CapacitorPlugin(name = "LocationAccuracy")
public class LocationAccuracyPlugin extends Plugin {

    private ActivityResultLauncher<IntentSenderRequest> intentSenderLauncher;
    private String pendingCallId;

    @Override
    public void load() {
        intentSenderLauncher = bridge.registerForActivityResult(
            new ActivityResultContracts.StartIntentSenderForResult(),
            this::handleResolutionResult
        );
    }

    @PluginMethod
    public void canRequest(PluginCall call) {
        int availability = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(getContext());
        JSObject ret = new JSObject();
        ret.put("canRequest", availability == ConnectionResult.SUCCESS && getActivity() != null);
        call.resolve(ret);
    }

    @PluginMethod
    public void request(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }

        int requestedPriority = call.getInt("priority", Priority.PRIORITY_HIGH_ACCURACY);
        int gmsPriority = mapPriority(requestedPriority);

        LocationRequest locationRequest = new LocationRequest.Builder(10000L)
            .setPriority(gmsPriority)
            .build();

        LocationSettingsRequest settingsRequest = new LocationSettingsRequest.Builder()
            .addLocationRequest(locationRequest)
            .setAlwaysShow(true)
            .build();

        LocationServices
            .getSettingsClient(activity)
            .checkLocationSettings(settingsRequest)
            .addOnSuccessListener(
                locationSettingsResponse -> {
                    JSObject ret = new JSObject();
                    ret.put("success", true);
                    ret.put("message", "Location settings already satisfied.");
                    call.resolve(ret);
                }
            )
            .addOnFailureListener(
                e -> {
                    if (e instanceof ResolvableApiException) {
                        try {
                            IntentSender intentSender = ((ResolvableApiException) e).getResolution().getIntentSender();
                            IntentSenderRequest request = new IntentSenderRequest.Builder(intentSender).build();
                            pendingCallId = call.getCallbackId();
                            bridge.saveCall(call);
                            intentSenderLauncher.launch(request);
                        } catch (Exception sendEx) {
                            pendingCallId = null;
                            call.reject("Unable to prompt for device location.", sendEx);
                        }
                    } else {
                        call.reject(e.getMessage() != null ? e.getMessage() : "Location settings cannot be changed.");
                    }
                }
            );
    }

    private void handleResolutionResult(ActivityResult result) {
        PluginCall savedCall = pendingCallId != null ? bridge.getSavedCall(pendingCallId) : null;
        pendingCallId = null;
        if (savedCall == null) {
            return;
        }

        if (result.getResultCode() == Activity.RESULT_OK) {
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "Device location enabled.");
            savedCall.resolve(ret);
        } else {
            savedCall.reject("Please turn on GPS to fetch your location", "USER_CANCELLED");
        }
        bridge.releaseCall(savedCall);
    }

    private int mapPriority(int requestedPriority) {
        // Support both Cordova-style enum values (0-4) and Play Services Priority constants (100-105)
        switch (requestedPriority) {
            case 0:
            case Priority.PRIORITY_PASSIVE:
                return Priority.PRIORITY_PASSIVE;
            case 1:
            case Priority.PRIORITY_LOW_POWER:
                return Priority.PRIORITY_LOW_POWER;
            case 2:
            case Priority.PRIORITY_BALANCED_POWER_ACCURACY:
                return Priority.PRIORITY_BALANCED_POWER_ACCURACY;
            case 3:
            case 4:
            case Priority.PRIORITY_HIGH_ACCURACY:
            default:
                return Priority.PRIORITY_HIGH_ACCURACY;
        }
    }
}
