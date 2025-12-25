import requests
import sys
import json
from datetime import datetime

class LeetCodeMergerAPITester:
    def __init__(self, base_url="https://leetcodemerge.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
        
        result = {
            "test_name": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        
        status = "✅ PASSED" if success else "❌ FAILED"
        print(f"{status} - {name}")
        if details:
            print(f"   Details: {details}")

    def run_test(self, name, method, endpoint, expected_status, data=None, timeout=30):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}" if endpoint else self.api_url
        headers = {'Content-Type': 'application/json'}

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=timeout)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=timeout)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}, Expected: {expected_status}"
            
            if success and response.content:
                try:
                    response_data = response.json()
                    details += f", Response keys: {list(response_data.keys()) if isinstance(response_data, dict) else 'Non-dict response'}"
                except:
                    details += ", Response: Non-JSON"
            
            self.log_test(name, success, details)
            return success, response.json() if success and response.content else {}

        except requests.exceptions.Timeout:
            self.log_test(name, False, f"Request timeout after {timeout}s")
            return False, {}
        except Exception as e:
            self.log_test(name, False, f"Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test the root API endpoint"""
        return self.run_test("Root API Endpoint", "GET", "", 200)

    def test_profile_data_invalid_urls(self):
        """Test profile-data endpoint with invalid URLs"""
        invalid_data = {
            "profile_url_1": "invalid_url",
            "profile_url_2": "another_invalid"
        }
        return self.run_test(
            "Profile Data - Invalid URLs", 
            "POST", 
            "profile-data", 
            400, 
            invalid_data
        )

    def test_profile_data_same_user(self):
        """Test profile-data endpoint with same user"""
        same_user_data = {
            "profile_url_1": "neal_wu",
            "profile_url_2": "neal_wu"
        }
        return self.run_test(
            "Profile Data - Same User", 
            "POST", 
            "profile-data", 
            400, 
            same_user_data
        )

    def test_profile_data_valid_users(self):
        """Test profile-data endpoint with valid LeetCode users"""
        # Using well-known LeetCode users
        valid_data = {
            "profile_url_1": "neal_wu",
            "profile_url_2": "tourist"
        }
        success, response = self.run_test(
            "Profile Data - Valid Users", 
            "POST", 
            "profile-data", 
            200, 
            valid_data,
            timeout=60  # LeetCode API can be slow
        )
        
        if success:
            # Validate response structure
            required_keys = ["profile1", "profile2"]
            profile_keys = ["username", "total_solved", "easy_solved", "medium_solved", "hard_solved"]
            
            for key in required_keys:
                if key not in response:
                    self.log_test(f"Profile Data Response - Missing {key}", False, f"Response: {response}")
                    return False, {}
                
                profile = response[key]
                for profile_key in profile_keys:
                    if profile_key not in profile:
                        self.log_test(f"Profile Data Response - Missing {profile_key} in {key}", False, f"Profile: {profile}")
                        return False, {}
            
            self.log_test("Profile Data Response Structure", True, "All required fields present")
        
        return success, response

    def test_process_stats(self):
        """Test process-stats endpoint"""
        # First get valid profile data
        success, profile_data = self.test_profile_data_valid_users()
        
        if not success:
            self.log_test("Process Stats - Skipped", False, "Could not get valid profile data")
            return False, {}

        # Test process-stats with the fetched data
        stats_data = {
            "profile1": profile_data["profile1"],
            "profile2": profile_data["profile2"]
        }
        
        success, response = self.run_test(
            "Process Stats", 
            "POST", 
            "process-stats", 
            200, 
            stats_data,
            timeout=30
        )
        
        if success:
            # Validate combined stats structure
            required_keys = ["profile1", "profile2", "combined", "id"]
            combined_keys = ["total_solved", "easy_solved", "medium_solved", "hard_solved", "overlap_stats"]
            
            for key in required_keys:
                if key not in response:
                    self.log_test(f"Process Stats Response - Missing {key}", False, f"Response keys: {list(response.keys())}")
                    return False, {}
            
            combined = response["combined"]
            for key in combined_keys:
                if key not in combined:
                    self.log_test(f"Process Stats Combined - Missing {key}", False, f"Combined keys: {list(combined.keys())}")
                    return False, {}
            
            self.log_test("Process Stats Response Structure", True, "All required fields present")
            return success, response
        
        return success, {}

    def test_stats_retrieval(self):
        """Test stats retrieval by ID"""
        # First process some stats
        success, stats_response = self.test_process_stats()
        
        if not success:
            self.log_test("Stats Retrieval - Skipped", False, "Could not process stats")
            return False, {}
        
        stats_id = stats_response.get("id")
        if not stats_id:
            self.log_test("Stats Retrieval - No ID", False, "No ID in process-stats response")
            return False, {}
        
        # Test retrieval
        return self.run_test(
            "Stats Retrieval by ID", 
            "GET", 
            f"stats/{stats_id}", 
            200
        )

    def test_recent_comparisons(self):
        """Test recent comparisons endpoint"""
        return self.run_test(
            "Recent Comparisons", 
            "GET", 
            "recent-comparisons", 
            200
        )

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting LeetCode Merger API Tests...")
        print(f"Testing against: {self.base_url}")
        print("=" * 60)

        # Test basic endpoints
        self.test_root_endpoint()
        
        # Test profile data endpoints
        self.test_profile_data_invalid_urls()
        self.test_profile_data_same_user()
        
        # Test with real data (this will take longer)
        print("\n⏳ Testing with real LeetCode profiles (this may take 30-60 seconds)...")
        self.test_profile_data_valid_users()
        
        # Test stats processing
        self.test_process_stats()
        
        # Test stats retrieval
        self.test_stats_retrieval()
        
        # Test recent comparisons
        self.test_recent_comparisons()

        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return 0
        else:
            print("⚠️  Some tests failed. Check the details above.")
            return 1

def main():
    tester = LeetCodeMergerAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())